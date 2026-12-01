import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { env } from '../config/env.js';
import { AppError } from '../lib/errors.js';
import { logAudit } from '../lib/audit.js';
import { imapConfigured, inspectDispatch, listSiteLetters, outgoingMessageId, sendAttachment, siteFolderStamp } from './mail.js';
import { renderLetterhead } from './letterheadDocx.js';
import {
  ActorId,
  BUILTIN_CORRESPONDENTS,
  OfficeState,
  acceptProject,
  acceptRequest,
  addCorrespondent,
  applyLetterhead,
  assignDocument,
  attachMaterials,
  attachScan,
  clarifyCorrespondent,
  clarifyKind,
  clarifyReply,
  confirmSentMail,
  createRequest,
  fileKind,
  findDoc,
  markLetterhead,
  moscowToday,
  recordDelivery,
  registerDocument,
  registerFromSite,
  replyRequest,
  returnMailBounce,
  retrySend,
  returnProject,
  returnRequest,
  saveDraft,
  queueSiteLetter,
  saveOutgoing,
  sendOutgoing,
  signerTitle,
  SITE_FOLDER,
  submitProject,
  takeDocument,
  visibleDocs,
} from '../lib/officeModel.js';

type OfficeUser = {
  id: number;
  role: string;
  full_name: string;
  position: string;
  role_ref?: { name: string; permissions: string[] } | null;
};

export interface OfficeStaff {
  id: string;
  title: string;
}

function actorOf(user: OfficeUser): ActorId {
  const roleName = user.role_ref?.name ?? '';
  const permissions = user.role_ref?.permissions ?? [];
  if (user.role === 'super_admin' || roleName === 'Директор') return 'director';
  if (roleName === 'Исполнитель') return 'executor';
  if (roleName === 'Делопроизводитель' || roleName === 'Сотрудник') return 'clerk';
  if (permissions.includes('appeals.create') || permissions.includes('appeals.edit')) return 'clerk';
  if (permissions.includes('appeals.view')) return 'executor';
  return 'lawyer';
}

function freshState(): OfficeState {
  return {
    docs: [],
    correspondents: BUILTIN_CORRESPONDENTS.map((item) => ({
      ...item,
      postal: item.postal.toLowerCase().includes('демонстрацион') ? '' : item.postal,
      handover: item.handover.toLowerCase().includes('демонстрацион') ? '' : item.handover,
    })),
    requests: [],
    siteDrafts: [],
  };
}

function asState(value: unknown): OfficeState {
  const state = (value && typeof value === 'object' ? value : {}) as Partial<OfficeState>;
  return {
    docs: Array.isArray(state.docs) ? state.docs : [],
    correspondents: Array.isArray(state.correspondents) ? state.correspondents : [],
    requests: Array.isArray(state.requests) ? state.requests : [],
    siteDrafts: Array.isArray(state.siteDrafts) ? state.siteDrafts : [],
    siteSync: state.siteSync?.folder && state.siteSync.uidValidity ? { folder: state.siteSync.folder, uidValidity: state.siteSync.uidValidity } : undefined,
  };
}

async function staffOf(): Promise<OfficeStaff[]> {
  const [users, positions] = await Promise.all([
    prisma.user.findMany({
      where: { role: { not: 'super_admin' }, is_active: true, access_status: 'active' },
      orderBy: { full_name: 'asc' },
      include: { role_ref: true },
    }),
    prisma.position.findMany(),
  ]);
  const titles = new Map(positions.map((item) => [item.code, item.title]));
  return users.map((user) => {
    const place = titles.get(user.position);
    return { id: String(user.id), title: place ? `${user.full_name} · ${place}` : user.full_name };
  });
}

function present(state: OfficeState, actor: ActorId, staffId: string): OfficeState {
  return {
    docs: visibleDocs(state, actor, staffId),
    correspondents: state.correspondents,
    requests:
      actor === 'director'
        ? state.requests
        : state.requests.filter((item) => {
            const sender = item.senderStaffId ? item.senderStaffId === staffId : item.sender === actor;
            const recipient = item.recipientStaffId ? item.recipientStaffId === staffId : item.recipient === actor;
            return sender || recipient;
          }),
    siteDrafts: actor === 'clerk' || actor === 'director' ? state.siteDrafts ?? [] : [],
  };
}

function stamp(before: OfficeState, after: OfficeState, name: string) {
  for (const doc of after.docs) {
    const previous = before.docs.find((item) => item.id === doc.id);
    const added = doc.events.length - (previous?.events.length ?? 0);
    for (let index = 0; index < added; index += 1) {
      if (!doc.events[index].actorName) doc.events[index].actorName = name;
    }
  }
}

type Args = Record<string, unknown>;

async function storeOfficeBlob(id: string, name: string, mime: string, content: Buffer, userId: number) {
  const sha256 = crypto.createHash('sha256').update(content).digest('hex');
  const previous = await prisma.officeBlob.findUnique({ where: { id } });
  if (previous?.sha256 && previous.sha256 !== sha256) throw new AppError(409, 'Эта версия файла уже сохранена и не заменяется');
  if (previous?.sha256 === sha256) return { id, name: previous.name, size: previous.size, sha256 };
  const dir = path.join(env.uploadDir, 'office');
  fs.mkdirSync(dir, { recursive: true });
  const stored = path.join(dir, `${id}${path.extname(name).toLowerCase()}`);
  fs.writeFileSync(stored, content);
  if (previous && previous.path !== stored) fs.rmSync(previous.path, { force: true });
  await prisma.officeBlob.upsert({
    where: { id },
    create: { id, name, mime, size: content.length, path: stored, sha256, user_id: userId },
    update: { name, mime, size: content.length, path: stored, sha256, user_id: userId },
  });
  return { id, name, size: content.length, sha256 };
}

async function runOp(state: OfficeState, op: string, args: Args, actor: ActorId, staffId: string, allowed: string[], userId: number) {
  const today = moscowToday();
  switch (op) {
    case 'registerDocument':
      return registerDocument(state, args.input as Parameters<typeof registerDocument>[1], actor, today);
    case 'registerFromSite':
      return registerFromSite(state, String(args.draftId ?? ''), args.input as Parameters<typeof registerFromSite>[2], actor, today);
    case 'assignDocument':
      return assignDocument(state, String(args.id ?? ''), args.input as Parameters<typeof assignDocument>[2], actor, allowed);
    case 'clarifyKind':
      return clarifyKind(state, String(args.id ?? ''), String(args.kind ?? ''), actor);
    case 'clarifyCorrespondent':
      return clarifyCorrespondent(state, String(args.id ?? ''), args.input as Parameters<typeof clarifyCorrespondent>[2], actor);
    case 'clarifyReply':
      return clarifyReply(state, String(args.id ?? ''), args.input as Parameters<typeof clarifyReply>[2], actor);
    case 'attachMaterials':
      return attachMaterials(state, String(args.id ?? ''), (args.files as Parameters<typeof attachMaterials>[2]) ?? [], actor);
    case 'takeDocument':
      return takeDocument(state, String(args.id ?? ''), actor, staffId);
    case 'saveDraft':
      return saveDraft(state, String(args.id ?? ''), args.input as Parameters<typeof saveDraft>[2], actor, staffId);
    case 'submitProject':
      if (args.draft) saveDraft(state, String(args.id ?? ''), args.draft as Parameters<typeof saveDraft>[2], actor, staffId);
      return submitProject(state, String(args.id ?? ''), actor, staffId);
    case 'returnProject':
      return returnProject(state, String(args.id ?? ''), String(args.note ?? ''), actor);
    case 'acceptProject':
      return acceptProject(state, String(args.id ?? ''), actor, today);
    case 'saveOutgoing':
      return saveOutgoing(state, String(args.id ?? ''), args.input as Parameters<typeof saveOutgoing>[2], actor);
    case 'applyLetterhead': {
      const id = String(args.id ?? '');
      const body = String(args.body ?? '');
      const outgoing = args.outgoing as { replyChannel: string; address: string; signerId: string } | undefined;
      if (outgoing) saveOutgoing(state, id, outgoing, actor);
      const doc = findDoc(state, id);
      if (!doc) throw new AppError(404, 'Документ не найден');
      const incoming = doc.incomingId ? findDoc(state, doc.incomingId) : undefined;
      const buffer = await renderLetterhead({
        number: doc.number,
        date: doc.date,
        party: doc.party,
        address: outgoing?.address ?? doc.address,
        signer: signerTitle(outgoing?.signerId || doc.signerId),
        title: doc.documentKind,
        body,
        parent: incoming
          ? { number: incoming.number, externalNumber: incoming.externalNumber, externalDate: incoming.externalDate, date: incoming.date }
          : undefined,
      });
      const stampId = crypto.createHash('sha256').update(buffer).digest('hex').slice(0, 12);
      const fileId = `letter-${doc.id}-${stampId}`.replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 80);
      const name = `${doc.number.replace(/[\\/:*?"<>|]/g, '_')}_на_бланке.docx`;
      const stored = await storeOfficeBlob(fileId, name, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer, userId);
      return applyLetterhead(state, id, { id: stored.id, name, size: stored.size, kind: 'word', sha256: stored.sha256 }, body, actor);
    }
    case 'markLetterhead':
      return markLetterhead(state, String(args.id ?? ''), actor);
    case 'attachScan':
      return attachScan(state, String(args.id ?? ''), (args.files as Parameters<typeof attachScan>[2]) ?? [], actor);
    case 'sendOutgoing': {
      const input = args.input as { date: string; channel: string };
      const id = String(args.id ?? '');
      if (input.channel !== 'Электронная почта') return sendOutgoing(state, id, input, actor, today);
      const doc = findDoc(state, id);
      if (!doc) throw new AppError(404, 'Документ не найден');
      if (doc.smtpMessageId && doc.flow === 'sent') return doc;
      if (!doc.address.includes('@')) throw new AppError(400, 'Укажите адрес электронной почты');
      if (doc.flow !== 'approved' || !doc.letterhead || !doc.signerId) throw new AppError(400, 'Сначала оформите бланк и приложите подписанный скан');
      const scan = [...doc.files].reverse().find((file) => file.kind === 'scan');
      if (!scan) throw new AppError(400, 'Нужен подписанный скан');
      const blob = await prisma.officeBlob.findUnique({ where: { id: scan.id } });
      if (!blob) throw new AppError(400, 'Подписанный скан не найден на сервере');
      const messageId = outgoingMessageId();
      try {
        const accepted = await sendAttachment({
          to: doc.address,
          subject: doc.number,
          text: 'Направляем ответ во вложении. Принятие письма сервером не подтверждает доставку.',
          filename: blob.name,
          content: fs.readFileSync(blob.path),
          contentType: blob.mime || 'application/pdf',
          messageId,
        });
        return sendOutgoing(state, id, input, actor, today, { messageId: accepted || messageId, result: 'accepted' });
      } catch (error) {
        if (error instanceof AppError && error.extra?.uncertain) {
          return sendOutgoing(state, id, input, actor, today, { messageId, result: 'uncertain' });
        }
        throw error;
      }
    }
    case 'recordDelivery':
      return recordDelivery(state, String(args.id ?? ''), args.input as Parameters<typeof recordDelivery>[2], actor);
    case 'retrySend':
      return retrySend(state, String(args.id ?? ''), String(args.reason ?? ''), actor);
    case 'addCorrespondent':
      return addCorrespondent(state, args.input as Parameters<typeof addCorrespondent>[1], actor);
    case 'createRequest':
      return createRequest(state, args.input as Parameters<typeof createRequest>[1], actor, today, staffId, allowed);
    case 'replyRequest':
      return replyRequest(state, String(args.id ?? ''), String(args.reply ?? ''), actor, staffId);
    case 'acceptRequest':
      return acceptRequest(state, String(args.id ?? ''), actor, staffId);
    case 'returnRequest':
      return returnRequest(state, String(args.id ?? ''), actor, staffId);
    default:
      throw new AppError(400, 'Неизвестное действие');
  }
}

export async function officeView(user: OfficeUser) {
  await scheduleMailSweep();
  const actor = actorOf(user);
  const staff = await staffOf();
  const row = await prisma.officeSnapshot.findUnique({ where: { id: 1 } });
  const state = row ? asState(row.payload) : freshState();
  if (!row) {
    await prisma.officeSnapshot.create({ data: { id: 1, rev: 0, payload: state as unknown as Prisma.InputJsonValue } });
  }
  return { rev: row?.rev ?? 0, state: present(state, actor, String(user.id)), staff, actor };
}

export async function officeCommand(user: OfficeUser, rev: number, op: string, args: Args) {
  if (op === 'importSiteSamples') throw new AppError(400, 'Демонстрационные письма в журнал не записываются');
  const actor = actorOf(user);
  const staff = await staffOf();
  const allowed = staff.map((item) => item.id);
  const result = await prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<Array<{ rev: number; payload: Prisma.JsonValue }>>`
      SELECT "rev", "payload" FROM "office_snapshot" WHERE "id" = 1 FOR UPDATE
    `;
    let currentRev = 0;
    let state = freshState();
    if (!locked.length) {
      await tx.officeSnapshot.create({ data: { id: 1, rev: 0, payload: state as unknown as Prisma.InputJsonValue } });
    } else {
      currentRev = locked[0].rev;
      state = asState(locked[0].payload);
    }
    if (rev !== currentRev) throw new AppError(409, 'Журнал уже изменился. Обновите страницу и повторите действие');
    const before = structuredClone(state);
    let produced: { id?: string } | void;
    try {
      produced = (await runOp(state, op, args, actor, String(user.id), allowed, user.id)) as { id?: string } | void;
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new AppError(400, error instanceof Error ? error.message : 'Не удалось сохранить');
    }
    stamp(before, state, user.full_name);
    await tx.officeSnapshot.update({
      where: { id: 1 },
      data: { rev: currentRev + 1, payload: state as unknown as Prisma.InputJsonValue },
    });
    const files = produced && typeof produced === 'object' && 'files' in produced ? (produced as { files?: { id: string; kind: string }[] }).files ?? [] : [];
    const fileId = [...files].reverse().find((file) => file.kind === 'word')?.id ?? '';
    return { rev: currentRev + 1, state, id: produced && typeof produced === 'object' ? produced.id ?? '' : '', fileId };
  }, { timeout: 30000 });
  await logAudit({ userId: user.id, entity: 'office', action: 'updated', title: `Журнал: ${op}`, payload: { op, id: result.id } });
  return { rev: result.rev, state: present(result.state, actor, String(user.id)), staff, id: result.id, fileId: result.fileId, actor };
}

function trackedMessageIds(state: OfficeState): string[] {
  return state.docs
    .filter((doc) => doc.direction === 'outgoing' && doc.channel === 'Электронная почта' && doc.smtpMessageId && doc.flow !== 'closed')
    .map((doc) => doc.smtpMessageId ?? '');
}

function applyMailReport(state: OfficeState, report: { sent: string[]; bounced: string[] }, actor: ActorId) {
  const bounced = new Set(report.bounced);
  const sent = new Set(report.sent);
  let confirmed = 0;
  let returned = 0;
  for (const doc of [...state.docs]) {
    if (!doc.smtpMessageId || doc.channel !== 'Электронная почта') continue;
    if (bounced.has(doc.smtpMessageId)) {
      const before = `${doc.flow}:${doc.status}`;
      returnMailBounce(state, doc.id, actor);
      if (`${doc.flow}:${doc.status}` !== before) returned += 1;
      continue;
    }
    if (sent.has(doc.smtpMessageId) && doc.smtpResult === 'uncertain') {
      confirmSentMail(state, doc.id, doc.smtpMessageId, actor);
      confirmed += 1;
    }
  }
  return { confirmed, returned };
}

export async function officeMailSweep(): Promise<{ confirmed: number; returned: number }> {
  if (!imapConfigured()) return { confirmed: 0, returned: 0 };
  const row = await prisma.officeSnapshot.findUnique({ where: { id: 1 } });
  if (!row) return { confirmed: 0, returned: 0 };
  const ids = trackedMessageIds(asState(row.payload));
  if (!ids.length) return { confirmed: 0, returned: 0 };
  const report = await inspectDispatch(ids);
  if (!report.sent.length && !report.bounced.length) return { confirmed: 0, returned: 0 };
  const applied = await prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<Array<{ rev: number; payload: Prisma.JsonValue }>>`
      SELECT "rev", "payload" FROM "office_snapshot" WHERE "id" = 1 FOR UPDATE
    `;
    if (!locked.length) return { confirmed: 0, returned: 0 };
    const before = asState(locked[0].payload);
    const state = asState(locked[0].payload);
    const counts = applyMailReport(state, report, 'clerk');
    if (!counts.confirmed && !counts.returned) return counts;
    stamp(before, state, 'Почта');
    await tx.officeSnapshot.update({
      where: { id: 1 },
      data: { rev: locked[0].rev + 1, payload: state as unknown as Prisma.InputJsonValue },
    });
    return counts;
  }, { timeout: 30000 });
  return applied;
}

let sweepTask: Promise<void> | null = null;
let sweptAt = 0;

export function scheduleMailSweep(): Promise<void> {
  if (!imapConfigured()) return Promise.resolve();
  if (sweepTask) return sweepTask;
  if (Date.now() - sweptAt < 60_000) return Promise.resolve();
  sweptAt = Date.now();
  sweepTask = officeMailSweep()
    .then(() => undefined)
    .catch((error: unknown) => {
      console.error('Сверка почты:', error instanceof Error ? error.message : error);
    })
    .finally(() => {
      sweepTask = null;
    });
  return sweepTask;
}

export async function officeSyncSite(user: OfficeUser, confirmReset: boolean) {
  if (actorOf(user) !== 'clerk') throw new AppError(403, 'Письма с сайта получает делопроизводитель');
  const stampBox = await siteFolderStamp();
  if (!stampBox.configured) {
    throw new AppError(400, 'Почта не настроена. Папка «Обращения с сайта» читается после указания ящика на сервере.');
  }
  const preview = asState((await prisma.officeSnapshot.findUnique({ where: { id: 1 } }))?.payload);
  const folderChanged = Boolean(preview.siteSync?.uidValidity && preview.siteSync.uidValidity !== stampBox.uidValidity);
  const known = (preview.siteDrafts ?? []).map((item) => item.sourceId).filter(Boolean);
  const box = folderChanged && !confirmReset ? { ...stampBox, messages: [] as Awaited<ReturnType<typeof listSiteLetters>>['messages'] } : await listSiteLetters(known);
  const report = await inspectDispatch(trackedMessageIds(preview));
  const actor = actorOf(user);
  const staff = await staffOf();
  const result = await prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<Array<{ rev: number; payload: Prisma.JsonValue }>>`
      SELECT "rev", "payload" FROM "office_snapshot" WHERE "id" = 1 FOR UPDATE
    `;
    let currentRev = 0;
    let state = freshState();
    if (!locked.length) {
      await tx.officeSnapshot.create({ data: { id: 1, rev: 0, payload: state as unknown as Prisma.InputJsonValue } });
    } else {
      currentRev = locked[0].rev;
      state = asState(locked[0].payload);
    }
    const before = structuredClone(state);
    const changed = Boolean(state.siteSync?.uidValidity && state.siteSync.uidValidity !== box.uidValidity);
    let added = 0;
    let held = 0;
    let notice = '';
    if (changed && !confirmReset) {
      held = box.messages.length;
      notice = 'Идентификатор папки «Обращения с сайта» изменился. Новые письма не записаны: нужна сверка.';
    } else {
      for (const message of box.messages) {
        const before = state.siteDrafts?.length ?? 0;
        const files = [];
        for (const [index, file] of message.attachments.entries()) {
          const fileId = `site-${message.contentHash.slice(0, 16)}-${index}`;
          const stored = await storeOfficeBlob(fileId, file.filename, file.contentType, file.content, user.id);
          files.push({ id: stored.id, name: file.filename, size: stored.size, kind: fileKind(file.filename), sha256: stored.sha256 });
        }
        queueSiteLetter(
          state,
          {
            id: message.sourceId,
            folder: SITE_FOLDER,
            party: message.party,
            email: message.email,
            subject: message.subject,
            text: message.text,
            ownerObject: '',
            files,
            messageId: message.messageId,
            contentHash: message.contentHash,
          },
          actor,
        );
        if ((state.siteDrafts?.length ?? 0) > before) added += 1;
      }
      state.siteSync = { folder: SITE_FOLDER, uidValidity: box.uidValidity };
      notice = added ? `Из папки «Обращения с сайта» получено писем: ${added}` : 'Новых писем в папке «Обращения с сайта» нет';
    }
    const mail = applyMailReport(state, report, actor);
    if (mail.confirmed) notice = `${notice} Сверено с папкой отправленных: ${mail.confirmed}.`.trim();
    if (mail.returned) notice = `${notice} Почта вернула писем: ${mail.returned}.`.trim();
    stamp(before, state, 'Почта');
    const changedState = JSON.stringify(before) !== JSON.stringify(state);
    if (!changedState) return { rev: currentRev, state, added, held, notice };
    await tx.officeSnapshot.update({
      where: { id: 1 },
      data: { rev: currentRev + 1, payload: state as unknown as Prisma.InputJsonValue },
    });
    return { rev: currentRev + 1, state, added, held, notice };
  }, { timeout: 30000 });
  return { rev: result.rev, state: present(result.state, actor, String(user.id)), staff, actor, added: result.added, held: result.held, notice: result.notice };
}

export async function canDownloadOfficeFile(user: OfficeUser, fileId: string) {
  const blob = await prisma.officeBlob.findUnique({ where: { id: fileId } });
  if (!blob) return null;
  if (blob.user_id === user.id) return blob;
  const row = await prisma.officeSnapshot.findUnique({ where: { id: 1 } });
  const visible = present(asState(row?.payload), actorOf(user), String(user.id));
  return JSON.stringify(visible).includes(`"${fileId}"`) ? blob : null;
}
