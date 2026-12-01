import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { Prisma, PrismaClient } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { AppError } from '../lib/errors.js';
import {
  AccessActor,
  AccountStatus,
  canApprove,
  canDisable,
  canDismiss,
  checkEmail,
  checkLogin,
  checkName,
  checkTitle,
  codeFromTitle,
  positionTitle,
  reasonOf,
  workplaceById,
  WORKPLACES,
} from '../lib/accessRules.js';

type Db = Prisma.TransactionClient | PrismaClient;

const STATUSES: AccountStatus[] = ['pending', 'active', 'blocked', 'rejected', 'dismissed'];

export interface AccessActorUser {
  id: number;
  kind: AccessActor;
  label: string;
}

interface StoredUser {
  id: number;
  full_name: string;
  login: string;
  email: string;
  position: string;
  requested_position: string;
  access_status: string;
  session_version: number;
  staff_number: string;
  password_set: boolean;
  block_reason: string;
  blocked_at: Date | null;
  dismissed_at: Date | null;
  approved_at: Date | null;
  created_at: Date;
  role: string;
  role_ref: { name: string } | null;
}

function fail(error: unknown): never {
  if (error instanceof AppError) throw error;
  if (error instanceof Error) throw new AppError(400, error.message);
  throw new AppError(400, 'Проверьте поля');
}

function statusOf(value: string): AccountStatus {
  return (STATUSES as string[]).includes(value) ? (value as AccountStatus) : 'active';
}

function iso(value: Date | null): string {
  return value ? value.toISOString() : '';
}

function payloadOf(value: Prisma.JsonValue | null): Record<string, unknown> {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value as Record<string, unknown>;
  return {};
}

function textOf(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

export function actorKind(user: { role: string; position: string; role_ref?: { name: string } | null }): AccessActor | 'staff' {
  if (user.role === 'super_admin') return 'owner';
  if (user.position === 'director' || user.role_ref?.name === 'Директор') return 'director';
  return 'staff';
}

function actorLabel(user: { role: string; full_name: string; position: string }): string {
  if (user.role === 'super_admin') return user.full_name ? `Владелец платформы · ${user.full_name}` : 'Владелец платформы';
  const title = positionTitle(user.position);
  if (user.full_name && user.full_name !== title) return `${title} · ${user.full_name}`;
  return user.full_name || title;
}

export async function loadActor(userId: number): Promise<AccessActorUser> {
  const user = await prisma.user.findUnique({ where: { id: userId }, include: { role_ref: true } });
  if (!user || !user.is_active) throw new AppError(401, 'Пользователь не найден или заблокирован');
  const kind = actorKind(user);
  if (kind === 'staff') throw new AppError(403, 'Управление доступно руководителю или владельцу');
  return { id: user.id, kind, label: actorLabel(user) };
}

async function controlOf(db: Db) {
  return db.platformControl.upsert({
    where: { id: 1 },
    create: { id: 1 },
    update: {},
  });
}

async function requireControl(db: Db, actor: AccessActorUser) {
  if (actor.kind !== 'director') return;
  const self = await db.user.findUnique({ where: { id: actor.id } });
  if (!self || self.access_status !== 'active' || !self.is_active) {
    throw new AppError(403, 'Личная учётная запись управляющего отключена');
  }
  const control = await controlOf(db);
  if (control.emergency_active && control.emergency_authority === 'owner') {
    throw new AppError(403, 'Блокировку владельца может снять только владелец платформы');
  }
}

async function requireWork(db: Db, actor: AccessActorUser) {
  await requireControl(db, actor);
  const control = await controlOf(db);
  if (control.emergency_active) throw new AppError(403, 'Доступ к СЭД временно приостановлен');
}

async function writeAudit(
  db: Db,
  actor: AccessActorUser,
  title: string,
  entityId: number | null,
  detail: string,
  extra?: Record<string, string>,
) {
  await db.auditEvent.create({
    data: {
      user_id: actor.id,
      entity: entityId == null ? 'access' : 'user',
      entity_id: entityId,
      action: 'updated',
      title,
      payload: { scope: 'access', text: detail, actorName: actor.label, ...extra },
    },
  });
}

async function roleId(db: Db, name: string, permissions: string[]): Promise<number> {
  const existing = await db.appRole.findUnique({ where: { name } });
  if (existing) return existing.id;
  const created = await db.appRole.create({ data: { name, permissions } });
  return created.id;
}

const DIRECTOR_PERMISSIONS = ['appeals.view', 'appeals.create', 'appeals.edit'];

const ROLE_PERMISSIONS: Record<string, string[]> = {
  Директор: DIRECTOR_PERMISSIONS,
  Юрист: ['legal.view'],
  Бухгалтер: ['accounting.view'],
  Техник: ['technical.view'],
  Сотрудник: ['appeals.view', 'appeals.create', 'appeals.edit', 'materials.view'],
};

async function applySeat(db: Db, position: string, allowHidden = false) {
  const row = await db.position.findUnique({ where: { code: position } });
  if (!row || (!row.is_active && !allowHidden)) throw new AppError(400, 'Выберите действующую должность');
  const id = await roleId(db, row.role_name, ROLE_PERMISSIONS[row.role_name] ?? []);
  return { role_id: id, departments: row.departments, title: row.title, roleName: row.role_name };
}

async function titleOf(db: Db, code: string): Promise<string> {
  const row = await db.position.findUnique({ where: { code } });
  return row?.title || positionTitle(code);
}

function staffNumber(id: number, current: string): string {
  return current || `СОТР-${String(id).padStart(4, '0')}`;
}

export async function snapshot(db: Db = prisma) {
  const [users, events, control, positions] = await Promise.all([
    db.user.findMany({
      where: { role: { not: 'super_admin' } },
      orderBy: { id: 'asc' },
      include: { role_ref: true },
    }),
    db.auditEvent.findMany({
      where: {
        OR: [{ entity: 'access' }, { entity: 'user', payload: { path: ['scope'], equals: 'access' } }],
      },
      orderBy: { id: 'asc' },
      take: 300,
      include: { user: true },
    }),
    controlOf(db),
    db.position.findMany({ orderBy: [{ sort_order: 'asc' }, { id: 'asc' }] }),
  ]);

  const historyByUser = new Map<number, { at: string; event: string; text: string; actorName: string; actorUserId: string }[]>();
  const positionHistory: { position: string; from: string; to: string; reason: string; actorName: string; at: string }[] = [];
  const audit = events.map((event) => {
    const payload = payloadOf(event.payload);
    const actorName = textOf(payload.actorName) || event.user?.full_name || '';
    const row = {
      at: event.created_at.toISOString(),
      event: event.title,
      text: textOf(payload.text),
      actorName,
      actorUserId: event.user_id ? String(event.user_id) : '',
    };
    if (event.entity === 'user' && event.entity_id) {
      const list = historyByUser.get(event.entity_id) ?? [];
      list.push(row);
      historyByUser.set(event.entity_id, list);
    }
    if (payload.kind === 'position' && textOf(payload.position)) {
      positionHistory.push({
        position: textOf(payload.position),
        from: textOf(payload.from),
        to: textOf(payload.to),
        reason: textOf(payload.reason) || row.text,
        actorName,
        at: row.at,
      });
    }
    return {
      at: row.at,
      event: row.event,
      detail: row.text,
      userId: event.entity_id ? String(event.entity_id) : '',
      actorName: row.actorName,
      actorUserId: row.actorUserId,
      actorPosition: '',
    };
  });

  return {
    rev: events.at(-1)?.id ?? 0,
    users: users.map((user) => toAccount(user, historyByUser.get(user.id) ?? [])),
    sessions: [],
    audit,
    emergency: control.emergency_active
      ? {
          active: true,
          authority: control.emergency_authority === 'director' ? 'director' : 'owner',
          startedAt: iso(control.emergency_started_at),
          startedByName: control.emergency_started_by_name,
          startedByUserId: control.emergency_started_by_id ? String(control.emergency_started_by_id) : '',
          reason: control.emergency_reason,
          revoked: control.emergency_revoked,
          restoredAt: iso(control.emergency_restored_at),
        }
      : null,
    emergencyHistory: [],
    positionHistory,
    positions: positions.map((item) => ({
      code: item.code,
      title: item.title,
      workplace: item.workplace,
      system: item.is_system,
      active: item.is_active,
      sort: item.sort_order,
    })),
    workplaces: WORKPLACES.map((item) => ({ id: item.id, label: item.label })),
  };
}

function toAccount(user: StoredUser, history: { at: string; event: string; text: string; actorName: string; actorUserId: string }[]) {
  return {
    id: String(user.id),
    number: staffNumber(user.id, user.staff_number),
    fullName: user.full_name,
    login: user.login,
    email: user.email,
    requestedPosition: user.requested_position,
    position: user.position,
    status: statusOf(user.access_status),
    sessionVersion: user.session_version,
    passwordSet: user.password_set,
    registeredAt: iso(user.created_at),
    approvedAt: iso(user.approved_at),
    blockedAt: iso(user.blocked_at),
    blockReason: user.block_reason,
    dismissedAt: iso(user.dismissed_at),
    history,
  };
}

function withActor(actor: AccessActorUser, work: (tx: Prisma.TransactionClient) => Promise<void>) {
  return prisma
    .$transaction(async (tx) => {
      await controlOf(tx);
      try {
        await work(tx);
      } catch (error) {
        fail(error);
      }
    })
    .then(() => snapshot());
}

export function registerAccount(
  actor: AccessActorUser,
  input: { surname: string; givenName: string; middle: string; login: string; email: string; requestedPosition: string },
) {
  return withActor(actor, async (tx) => {
    await requireWork(tx, actor);
    const fullName = checkName(input.surname, input.givenName, input.middle ?? '');
    const login = checkLogin(input.login);
    const email = checkEmail(input.email ?? '');
    const requested = await tx.position.findUnique({ where: { code: input.requestedPosition } });
    if (!requested || !requested.is_active) fail(new Error('Выберите должность для рассмотрения руководителем'));
    if (requested.role_name === 'Директор' && actor.kind !== 'owner') fail(new Error('Должность руководителя назначает владелец'));
    const taken = await tx.user.findFirst({ where: { login: { equals: login, mode: 'insensitive' } } });
    if (taken) fail(new Error('Этот логин уже занят, в том числе отключённой учётной записью'));
    const password_hash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);
    const created = await tx.user.create({
      data: {
        full_name: fullName,
        login,
        email,
        password_hash,
        password_set: false,
        is_active: false,
        access_status: 'pending',
        requested_position: input.requestedPosition,
        position: '',
        role: 'user',
      },
    });
    const number = staffNumber(created.id, '');
    await tx.user.update({ where: { id: created.id }, data: { staff_number: number } });
    await writeAudit(tx, actor, 'Подана заявка на доступ', created.id, `${fullName} · ${requested.title}`);
  });
}

export function approveAccount(
  actor: AccessActorUser,
  id: number,
  input: { position: string; reason: string; replace: boolean; password?: string },
) {
  return withActor(actor, async (tx) => {
    await requireWork(tx, actor);
    const user = await tx.user.findUnique({ where: { id } });
    if (!user || user.role === 'super_admin') fail(new Error('Допуск этой учётной записи недоступен'));
    const view = { status: user.access_status, position: user.position };
    if (!canApprove(view, actor.kind)) fail(new Error('Допуск этой учётной записи недоступен'));
    const position = user.position === 'director' ? 'director' : input.position || user.position || user.requested_position;
    const seat = await applySeat(tx, position, user.position === position);
    if (seat.roleName === 'Директор' && actor.kind !== 'owner' && user.position !== position) {
      fail(new Error('Должность руководителя назначает владелец'));
    }
    const why = reasonOf(input.reason, 'основание допуска');
    const password = input.password?.trim() ?? '';
    let password_hash: string | undefined;
    if (password) {
      if (password.length < 4) fail(new Error('Пароль минимум 4 символа'));
      password_hash = await bcrypt.hash(password, 10);
    } else if (!user.password_set) {
      fail(new Error('Задайте пароль для входа'));
    }
    const previous = user.access_status;
    await tx.user.update({
      where: { id: user.id },
      data: {
        position,
        access_status: 'active',
        is_active: true,
        approved_at: new Date(),
        session_version: { increment: 1 },
        blocked_at: null,
        block_reason: '',
        dismissed_at: null,
        role_id: seat.role_id,
        departments: seat.departments,
        ...(password_hash ? { password_hash, password_set: true } : {}),
      },
    });
    const event = previous === 'dismissed' ? 'Работа возобновлена после увольнения' : previous === 'blocked' ? 'Доступ возобновлён' : 'Доступ подтверждён';
    await writeAudit(tx, actor, event, user.id, `${user.full_name} · ${seat.title}. ${why}`, {
      kind: 'position',
      position,
      from: '',
      to: user.full_name,
      reason: why,
    });
  });
}

export function rejectAccount(actor: AccessActorUser, id: number, reason: string) {
  return withActor(actor, async (tx) => {
    await requireWork(tx, actor);
    const user = await tx.user.findUnique({ where: { id } });
    if (!user || user.access_status !== 'pending') fail(new Error('Укажите причину отклонения заявки'));
    const why = reasonOf(reason, 'причину отклонения');
    await tx.user.update({
      where: { id },
      data: { access_status: 'rejected', is_active: false, block_reason: why },
    });
    await writeAudit(tx, actor, 'Отклонена заявка на доступ', id, why);
  });
}

async function blockUser(tx: Prisma.TransactionClient, actor: AccessActorUser, user: { id: number; full_name: string; position: string; access_status: string; role: string }, why: string) {
  if (user.role === 'super_admin' || !canDisable({ status: user.access_status, position: user.position }, actor.kind)) {
    throw new AppError(400, 'Отключение этой учётной записи недоступно');
  }
  await tx.user.update({
    where: { id: user.id },
    data: {
      access_status: 'blocked',
      is_active: false,
      session_version: { increment: 1 },
      blocked_at: new Date(),
      block_reason: why,
    },
  });
  await writeAudit(tx, actor, 'Отключён доступ и отозваны сеансы', user.id, why, {
    ...(user.position
      ? { kind: 'position', position: user.position, from: user.full_name, to: '', reason: why }
      : {}),
  });
}

export function disableAccount(actor: AccessActorUser, id: number, reason: string) {
  return withActor(actor, async (tx) => {
    await requireWork(tx, actor);
    const user = await tx.user.findUnique({ where: { id } });
    if (!user) fail(new Error('Отключение этой учётной записи недоступно'));
    const why = reasonOf(reason, 'основание отключения');
    await blockUser(tx, actor, user, why);
  });
}

export function dismissAccount(actor: AccessActorUser, id: number) {
  return withActor(actor, async (tx) => {
    await requireWork(tx, actor);
    const user = await tx.user.findUnique({ where: { id } });
    if (!user || user.role === 'super_admin' || !canDismiss({ status: user.access_status, position: user.position })) {
      fail(new Error('Увольнение этой учётной записи недоступно'));
    }
    const why = 'Увольнение сотрудника: доступ к СЭД закрыт';
    await tx.user.update({
      where: { id: user.id },
      data: {
        access_status: 'dismissed',
        is_active: false,
        session_version: { increment: 1 },
        dismissed_at: new Date(),
        blocked_at: new Date(),
        block_reason: why,
      },
    });
    await writeAudit(tx, actor, 'Закрыт доступ при увольнении', user.id, `${user.full_name} · ${await titleOf(tx, user.position)}`, {
      ...(user.position ? { kind: 'position', position: user.position, from: user.full_name, to: '', reason: why } : {}),
    });
  });
}

export function pauseAll(actor: AccessActorUser, reason: string) {
  return withActor(actor, async (tx) => {
    await requireControl(tx, actor);
    const why = reasonOf(reason, 'причину приостановки');
    const current = await controlOf(tx);
    const escalating = current.emergency_active && actor.kind === 'owner' && current.emergency_authority !== 'owner';
    if (current.emergency_active && !escalating) fail(new Error('Общая блокировка уже включена'));
    const bumped = await tx.user.updateMany({
      where: {
        role: { not: 'super_admin' },
        access_status: 'active',
        is_active: true,
        ...(actor.kind === 'director' ? { id: { not: actor.id } } : {}),
      },
      data: { session_version: { increment: 1 } },
    });
    await tx.platformControl.update({
      where: { id: 1 },
      data: {
        emergency_active: true,
        emergency_authority: actor.kind,
        emergency_reason: why,
        emergency_started_at: new Date(),
        emergency_started_by_id: actor.id,
        emergency_started_by_name: actor.label,
        emergency_revoked: bumped.count,
        emergency_restored_at: null,
      },
    });
    const title = actor.kind === 'owner' ? 'Владелец приостановил доступ, включая руководителя' : 'Приостановлен доступ ко всей СЭД';
    await writeAudit(tx, actor, title, null, `${why}. Завершено входов: ${bumped.count}`);
  });
}

export function resumeAll(actor: AccessActorUser, reason: string) {
  return withActor(actor, async (tx) => {
    await requireControl(tx, actor);
    const current = await controlOf(tx);
    if (!current.emergency_active) fail(new Error('Общая приостановка не включена'));
    if (current.emergency_authority === 'owner' && actor.kind !== 'owner') {
      fail(new Error('Восстановление разрешено только владельцу'));
    }
    const why = reasonOf(reason, 'причину восстановления');
    await tx.platformControl.update({
      where: { id: 1 },
      data: { emergency_active: false, emergency_restored_at: new Date() },
    });
    await writeAudit(tx, actor, 'Восстановлена возможность личного входа', null, `${why}. Отозванные сеансы не восстанавливаются; индивидуальные блокировки сохраняются`);
  });
}

async function freshCode(tx: Prisma.TransactionClient, title: string): Promise<string> {
  const base = codeFromTitle(title);
  let code = base;
  let n = 2;
  while (await tx.position.findUnique({ where: { code } })) {
    code = `${base}-${n++}`.slice(0, 48);
  }
  return code;
}

export function createPosition(actor: AccessActorUser, input: { title: string; workplace: string }) {
  return withActor(actor, async (tx) => {
    await requireWork(tx, actor);
    const title = checkTitle(input.title);
    const place = workplaceById(input.workplace);
    if (!place) fail(new Error('Выберите раздел для должности'));
    if (place.roleName === 'Директор' && actor.kind !== 'owner') fail(new Error('Должность руководителя назначает владелец'));
    const same = await tx.position.findFirst({ where: { title: { equals: title, mode: 'insensitive' }, is_active: true } });
    if (same) fail(new Error('Такая должность уже есть'));
    const max = await tx.position.aggregate({ _max: { sort_order: true } });
    await tx.position.create({
      data: {
        code: await freshCode(tx, title),
        title,
        workplace: place.id,
        role_name: place.roleName,
        departments: [...place.departments],
        sort_order: (max._max.sort_order ?? 0) + 1,
      },
    });
    await writeAudit(tx, actor, 'Добавлена должность', null, `${title} · ${place.label}`);
  });
}

export function updatePosition(actor: AccessActorUser, code: string, input: { title: string; workplace: string }) {
  return withActor(actor, async (tx) => {
    await requireWork(tx, actor);
    const row = await tx.position.findUnique({ where: { code } });
    if (!row || !row.is_active) fail(new Error('Должность не найдена'));
    const title = checkTitle(input.title);
    const place = workplaceById(input.workplace);
    if (!place) fail(new Error('Выберите раздел для должности'));
    if (row.code === 'director' && place.id !== 'director') fail(new Error('Раздел руководителя не меняется'));
    if (place.roleName === 'Директор' && actor.kind !== 'owner') fail(new Error('Должность руководителя назначает владелец'));
    const same = await tx.position.findFirst({
      where: { title: { equals: title, mode: 'insensitive' }, is_active: true, code: { not: row.code } },
    });
    if (same) fail(new Error('Такая должность уже есть'));
    await tx.position.update({
      where: { code: row.code },
      data: { title, workplace: place.id, role_name: place.roleName, departments: [...place.departments] },
    });
    if (row.workplace !== place.id) {
      const seat = await applySeat(tx, row.code, true);
      await tx.user.updateMany({
        where: { position: row.code, access_status: 'active', is_active: true },
        data: { role_id: seat.role_id, departments: seat.departments },
      });
    }
    await writeAudit(tx, actor, 'Изменена должность', null, `${row.title} → ${title} · ${place.label}`);
  });
}

export function hidePosition(actor: AccessActorUser, code: string) {
  return withActor(actor, async (tx) => {
    await requireWork(tx, actor);
    const row = await tx.position.findUnique({ where: { code } });
    if (!row || !row.is_active) fail(new Error('Должность не найдена'));
    if (row.is_system) fail(new Error('Эту должность нельзя скрыть'));
    const busy = await tx.user.count({ where: { position: row.code, access_status: 'active', is_active: true } });
    if (busy > 0) fail(new Error('Сначала закройте доступ сотрудникам на этой должности'));
    await tx.position.update({ where: { code: row.code }, data: { is_active: false } });
    await writeAudit(tx, actor, 'Должность скрыта', null, row.title);
  });
}
