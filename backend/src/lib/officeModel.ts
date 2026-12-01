export type Flow =
  | 'registered'
  | 'assigned'
  | 'inwork'
  | 'revision'
  | 'review'
  | 'preparing'
  | 'approved'
  | 'sent'
  | 'closed'
  | 'deliveryFailed'
  | 'draft';

export type Direction = 'incoming' | 'outgoing';
export type FileKind = 'word' | 'scan' | 'other';
export type ActorId = 'clerk' | 'director' | 'executor' | 'lawyer' | 'tech';

export interface OfficeFile {
  id: string;
  name: string;
  size: number;
  kind: FileKind;
  sha256?: string;
}

export interface OfficeEvent {
  at: string;
  actor: ActorId;
  event: string;
  detail: string;
  actorName?: string;
}

export interface OfficeDoc {
  id: string;
  number: string;
  date: string;
  direction: Direction;
  documentKind: string;
  party: string;
  correspondentId: string;
  subject: string;
  externalNumber: string;
  externalDate: string;
  channel: string;
  replyChannel: string;
  address: string;
  requiresAnswer: boolean;
  due: string;
  flow: Flow;
  status: string;
  assignee: string;
  coAssignees: string[];
  task: string;
  files: OfficeFile[];
  draftText: string;
  draftFiles: OfficeFile[];
  versions: { id: string; text: string; files: OfficeFile[]; at: string }[];
  returnNote: string;
  incomingId: string;
  answerOutgoingId: string;
  signerId: string;
  letterhead: boolean;
  letterBody?: string;
  smtpMessageId?: string;
  smtpResult?: 'accepted' | 'uncertain' | '';
  dispatch: { date: string; channel: string } | null;
  dispatchHistory: { date: string; channel: string; note: string }[];
  delivery: { result: 'delivered' | 'failed'; note: string } | null;
  events: OfficeEvent[];
  clientKey?: string;
}

export interface Correspondent {
  id: string;
  name: string;
  group: string;
  email: string;
  postal: string;
  handover: string;
  preferredChannel: string;
}

export interface OfficeRequest {
  id: string;
  title: string;
  description: string;
  sender: ActorId;
  recipient: ActorId;
  due: string;
  status: 'Ожидает ответа' | 'Ответ предоставлен' | 'Ответ принят' | 'На доработке';
  reply: string;
  context: string;
  senderStaffId?: string;
  recipientStaffId?: string;
}

export interface SiteDraft {
  id: string;
  sourceId: string;
  folder: string;
  party: string;
  email: string;
  subject: string;
  text: string;
  ownerObject: string;
  status: 'draft' | 'registered';
  mailId: string;
  files: OfficeFile[];
  messageId?: string;
  contentHash?: string;
}

export interface OfficeState {
  docs: OfficeDoc[];
  correspondents: Correspondent[];
  requests: OfficeRequest[];
  siteDrafts: SiteDraft[];
  siteSync?: { folder: string; uidValidity: string };
}

export const SITE_FOLDER = 'Обращения с сайта';

const SITE_MAIL: Array<Omit<SiteDraft, 'status' | 'mailId' | 'files' | 'id'> & { attachment: boolean }> = [
  {
    sourceId: 'demo-site-001',
    folder: SITE_FOLDER,
    party: 'Демонстрационный заявитель с сайта № 1',
    email: 'site-owner@example.invalid',
    subject: 'ДЕМО: освещение в подъезде',
    text: 'Прошу проверить освещение в подъезде. Фотографии и сведения приложены к обращению с сайта.',
    ownerObject: 'Демонстрационный дом № 1, квартира 101',
    attachment: true,
  },
  {
    sourceId: 'demo-site-002',
    folder: SITE_FOLDER,
    party: 'Демонстрационный заявитель с сайта № 2',
    email: 'site-owner2@example.invalid',
    subject: 'ДЕМО: уточнение по показаниям',
    text: 'Прошу уточнить порядок передачи показаний приборов учёта.',
    ownerObject: 'Демонстрационный дом № 2',
    attachment: false,
  },
];

export const DOCUMENT_KINDS = [
  'Заявление',
  'Жалоба',
  'Запрос',
  'Требование',
  'Представление',
  'Предписание',
  'Уведомление',
  'Претензия',
  'Исковое заявление',
  'Ответ на обращение',
  'Ответ на запрос',
  'Отзыв на иск',
  'Сопроводительное письмо',
  'Акт',
  'Договор',
  'Протокол',
];

export const REPLY_CHANNELS = ['Электронная почта', 'Почта России', 'Нарочно'] as const;

export const SIGNERS = [
  { id: 'director', title: 'Исполнительный директор' },
  { id: 'engineer', title: 'Главный инженер' },
  { id: 'exploitation', title: 'Инженер по эксплуатации' },
] as const;

export const ASSIGNEES = [
  { id: 'executor', title: 'Исполнитель' },
  { id: 'lawyer', title: 'Юрист' },
  { id: 'tech', title: 'Техник' },
] as const;

export const ACTOR_LABEL: Record<ActorId, string> = {
  clerk: 'Делопроизводитель',
  director: 'Исполнительный директор',
  executor: 'Исполнитель',
  lawyer: 'Юрист',
  tech: 'Техник',
};

export const BUILTIN_CORRESPONDENTS: Correspondent[] = [
  { id: 'owners', name: 'Обращения собственников', group: 'Собственники', email: '', postal: '', handover: '', preferredChannel: 'Электронная почта' },
  ...[
    ['west', 'Западного'],
    ['karasun', 'Карасунского'],
    ['prikuban', 'Прикубанского'],
    ['central', 'Центрального'],
  ].map(([id, district]) => ({
    id: `prosecutor-${id}`,
    name: `Прокуратура ${district} административного округа г. Краснодара`,
    group: 'Прокуратура',
    email: '',
    postal: '',
    handover: '',
    preferredChannel: 'Почта России',
  })),
  { id: 'nesk', name: 'НЭСК', group: 'Ресурсоснабжающие организации', email: '', postal: '', handover: '', preferredChannel: 'Электронная почта' },
  { id: 'tns', name: 'ТНС', group: 'Ресурсоснабжающие организации', email: '', postal: '', handover: '', preferredChannel: 'Электронная почта' },
  { id: 'kalinin-vodokanal', name: 'Калининский водоканал', group: 'Ресурсоснабжающие организации', email: '', postal: '', handover: '', preferredChannel: 'Почта России' },
  { id: 'vodokanal', name: 'Краснодар Водоканал', group: 'Ресурсоснабжающие организации', email: '', postal: '', handover: '', preferredChannel: 'Электронная почта' },
  { id: 'mrg', name: 'МРГ', group: 'Ресурсоснабжающие организации', email: '', postal: '', handover: '', preferredChannel: 'Электронная почта' },
  { id: 'gorgaz', name: 'Краснодаргоргаз', group: 'Ресурсоснабжающие организации', email: '', postal: '', handover: '', preferredChannel: 'Почта России' },
  { id: 'kti', name: 'Кубаньтеплоинжениринг (КТИ)', group: 'Ресурсоснабжающие организации', email: '', postal: '', handover: '', preferredChannel: 'Почта России' },
  { id: 'administration', name: 'Администрация МО Краснодар', group: 'Органы власти и учреждения', email: '', postal: '', handover: '', preferredChannel: 'Почта России' },
  { id: 'gji', name: 'ГЖИ', group: 'Органы власти и учреждения', email: '', postal: 'г. Краснодар, демонстрационный адрес ГЖИ', handover: 'канцелярия ГЖИ', preferredChannel: 'Почта России' },
  { id: 'uzhv', name: 'УЖВ', group: 'Органы власти и учреждения', email: '', postal: '', handover: '', preferredChannel: 'Почта России' },
];

export function moscowToday(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Moscow' }).format(now);
}

export function fileKind(name: string): FileKind {
  const lower = name.toLowerCase();
  if (lower.endsWith('.doc') || lower.endsWith('.docx')) return 'word';
  if (lower.endsWith('.pdf') || /\.(jpe?g|png|tif|tiff|webp)$/.test(lower)) return 'scan';
  return 'other';
}

export function personTitle(id: string, staff?: { id: string; title: string }[]): string {
  return staff?.find((item) => item.id === id)?.title || ASSIGNEES.find((item) => item.id === id)?.title || ACTOR_LABEL[id as ActorId] || id;
}

export function signerTitle(id: string): string {
  return SIGNERS.find((item) => item.id === id)?.title || '';
}

export function correspondentById(state: OfficeState, id: string): Correspondent | undefined {
  return state.correspondents.find((item) => item.id === id);
}

export function findDoc(state: OfficeState, id: string): OfficeDoc | undefined {
  return state.docs.find((item) => item.id === id);
}

function clean(value: string): string {
  return value.trim();
}

function iso(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T12:00:00Z`));
}

function assertClerk(actor: ActorId) {
  if (actor !== 'clerk') throw new Error('Это действие выполняет делопроизводитель');
}

function docOf(state: OfficeState, id: string): OfficeDoc {
  const doc = findDoc(state, id);
  if (!doc) throw new Error('Документ не найден');
  return doc;
}

function log(doc: OfficeDoc, actor: ActorId, event: string, detail = '', actorName = '') {
  doc.events.unshift({ at: new Date().toISOString(), actor, event, detail, actorName });
}

function nextNumber(state: OfficeState, direction: Direction, date: string): string {
  const prefix = `${direction === 'incoming' ? 'ВХ' : 'ИСХ'}-${date.slice(0, 4)}-`;
  const max = state.docs
    .filter((item) => item.number.startsWith(prefix))
    .reduce((acc, item) => Math.max(acc, Number(item.number.slice(prefix.length)) || 0), 0);
  return prefix + String(max + 1).padStart(4, '0');
}

function nextId(state: OfficeState, prefix: string): string {
  let n = state.docs.length + state.requests.length + 1;
  while (state.docs.some((item) => item.id === `${prefix}-${n}`) || state.requests.some((item) => item.id === `${prefix}-${n}`)) n += 1;
  return `${prefix}-${n}`;
}

function blankDoc(partial: Partial<OfficeDoc> & Pick<OfficeDoc, 'id' | 'number' | 'date' | 'direction' | 'party' | 'subject' | 'flow' | 'status'>): OfficeDoc {
  return {
    documentKind: '',
    correspondentId: '',
    externalNumber: '',
    externalDate: '',
    channel: '',
    replyChannel: '',
    address: '',
    requiresAnswer: false,
    due: '',
    assignee: '',
    coAssignees: [],
    task: '',
    files: [],
    draftText: '',
    draftFiles: [],
    versions: [],
    returnNote: '',
    incomingId: '',
    answerOutgoingId: '',
    signerId: '',
    letterhead: false,
    dispatch: null,
    dispatchHistory: [],
    delivery: null,
    events: [],
    ...partial,
  };
}

function wordFiles(files: OfficeFile[]): OfficeFile[] {
  return files.filter((file) => file.kind === 'word');
}

export function isLate(doc: OfficeDoc, today: string): boolean {
  return Boolean(doc.due && doc.due < today && doc.requiresAnswer && !['sent', 'closed', 'cancelled'].includes(doc.flow));
}

export function deadlineLabel(doc: OfficeDoc, today: string, linked?: OfficeDoc | null): string {
  if (doc.flow === 'deliveryFailed') return 'Не доставлено';
  if (doc.direction === 'incoming' && ['sent', 'closed'].includes(doc.flow)) {
    const sent = linked?.dispatch?.date;
    if (sent && doc.due && sent > doc.due) return `Ответ направлен ${sent.split('-').reverse().join('.')} с нарушением срока`;
    if (sent) return `Ответ направлен ${sent.split('-').reverse().join('.')}`;
    return 'Завершено';
  }
  if (!doc.due) return doc.requiresAnswer ? 'Требуется назначить срок' : 'Срок не указан';
  if (doc.due < today && !['sent', 'closed'].includes(doc.flow)) return `Просрочено · ${doc.due.split('-').reverse().join('.')}`;
  if (doc.due === today) return 'Срок сегодня';
  return `Ответ до ${doc.due.split('-').reverse().join('.')}`;
}

export function visibleDocs(state: OfficeState, actor: ActorId, staffId = ''): OfficeDoc[] {
  if (actor === 'clerk' || actor === 'director') return state.docs;
  const who = staffId || actor;
  return state.docs.filter((doc) => doc.direction === 'incoming' && (doc.assignee === who || doc.coAssignees.includes(who)));
}

export function canRead(state: OfficeState, doc: OfficeDoc, actor: ActorId, staffId = ''): boolean {
  if (actor === 'clerk' || actor === 'director') return true;
  const who = staffId || actor;
  const incoming = doc.direction === 'incoming' ? doc : findDoc(state, doc.incomingId);
  if (!incoming) return false;
  return incoming.assignee === who || incoming.coAssignees.includes(who);
}

export interface RegisterInput {
  direction: Direction;
  date: string;
  correspondentId: string;
  party: string;
  documentKind: string;
  subject: string;
  externalNumber: string;
  externalDate: string;
  requiresAnswer: boolean;
  due: string;
  replyChannel: string;
  address: string;
  files: OfficeFile[];
  rememberCorrespondent: boolean;
  clientKey?: string;
}

export function registerDocument(state: OfficeState, input: RegisterInput, actor: ActorId, today: string): OfficeDoc {
  assertClerk(actor);
  const clientKey = clean(input.clientKey ?? '');
  if (clientKey) {
    const existing = state.docs.find((item) => item.clientKey === clientKey);
    if (existing) return existing;
  }
  if (!['incoming', 'outgoing'].includes(input.direction)) throw new Error('Выберите направление');
  if (!iso(input.date) || input.date > today) throw new Error('Дата регистрации не должна быть в будущем');
  const party = clean(input.party);
  const subject = clean(input.subject);
  if (!party || !subject) throw new Error('Заполните отправителя или адресата и тему');
  if (!DOCUMENT_KINDS.includes(input.documentKind)) throw new Error('Выберите вид документа');
  if (input.requiresAnswer && input.direction === 'incoming' && (!iso(input.due) || input.due < input.date)) {
    throw new Error('Укажите срок ответа не раньше даты регистрации');
  }
  if (input.files.length > 5) throw new Error('Можно приложить до 5 файлов за один раз');
  let correspondentId = input.correspondentId;
  if (correspondentId === 'other') {
    if (input.rememberCorrespondent) {
      const existing = state.correspondents.find((item) => item.name.toLocaleLowerCase('ru') === party.toLocaleLowerCase('ru'));
      if (existing) correspondentId = existing.id;
      else {
        const created: Correspondent = {
          id: `custom-${state.correspondents.length + 1}`,
          name: party,
          group: 'Другие организации',
          email: '',
          postal: '',
          handover: '',
          preferredChannel: input.replyChannel || 'Почта России',
        };
        state.correspondents.push(created);
        correspondentId = created.id;
      }
    } else correspondentId = '';
  } else if (!correspondentById(state, correspondentId)) {
    throw new Error('Выберите корреспондента из списка или вариант «Другой корреспондент»');
  }
  const channel = input.direction === 'outgoing' ? input.replyChannel || 'Почта России' : 'Бумажный документ';
  const doc = blankDoc({
    id: nextId(state, 'doc'),
    number: nextNumber(state, input.direction, input.date),
    date: input.date,
    direction: input.direction,
    documentKind: input.documentKind,
    party,
    correspondentId,
    subject,
    externalNumber: clean(input.externalNumber),
    externalDate: input.externalDate,
    channel,
    replyChannel: input.replyChannel,
    address: clean(input.address),
    requiresAnswer: input.direction === 'incoming' && input.requiresAnswer,
    due: input.requiresAnswer ? input.due : '',
    flow: input.direction === 'incoming' ? 'registered' : 'draft',
    status: input.direction === 'incoming' ? 'Зарегистрировано' : 'Проект исходящего',
    files: input.files,
    clientKey,
  });
  state.docs.unshift(doc);
  log(doc, actor, 'Документ зарегистрирован', doc.number);
  return doc;
}

export function queueSiteLetter(
  state: OfficeState,
  message: {
    id: string;
    folder: string;
    party: string;
    email: string;
    subject: string;
    text: string;
    ownerObject: string;
    files?: OfficeFile[];
    messageId?: string;
    contentHash?: string;
  },
  actor: ActorId,
): SiteDraft {
  assertClerk(actor);
  if (message.folder !== SITE_FOLDER) throw new Error('Разрешена только папка «Обращения с сайта»');
  if (!clean(message.id) || !clean(message.subject) || !clean(message.party)) throw new Error('Проверьте письмо');
  state.siteDrafts ??= [];
  const messageId = clean(message.messageId ?? '');
  const contentHash = clean(message.contentHash ?? '');
  const existing = state.siteDrafts.find(
    (item) => item.sourceId === message.id || (messageId && item.messageId === messageId) || (contentHash && item.contentHash === contentHash),
  );
  if (existing) return existing;
  const safeId = message.id.replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 48);
  const draft: SiteDraft = {
    id: `site-${safeId || state.siteDrafts.length + 1}`,
    sourceId: message.id,
    folder: message.folder,
    party: clean(message.party),
    email: clean(message.email),
    subject: clean(message.subject),
    text: clean(message.text),
    ownerObject: clean(message.ownerObject),
    status: 'draft',
    mailId: '',
    files: message.files ?? [],
    messageId,
    contentHash,
  };
  state.siteDrafts.push(draft);
  return draft;
}

export function importSiteSamples(state: OfficeState, actor: ActorId): SiteDraft[] {
  const before = state.siteDrafts?.length ?? 0;
  for (const message of SITE_MAIL) {
    queueSiteLetter(
      state,
      {
        id: message.sourceId,
        folder: message.folder,
        party: message.party,
        email: message.email,
        subject: message.subject,
        text: message.text,
        ownerObject: message.ownerObject,
        files: message.attachment ? [{ id: `site-file-${message.sourceId}`, name: 'foto-s-sayta.pdf', size: 12000, kind: 'scan' }] : [],
      },
      actor,
    );
  }
  return state.siteDrafts.slice(before);
}

export function registerFromSite(state: OfficeState, draftId: string, input: RegisterInput, actor: ActorId, today: string): OfficeDoc {
  assertClerk(actor);
  const draft = state.siteDrafts?.find((item) => item.id === draftId);
  if (!draft || draft.status !== 'draft') throw new Error('Письмо уже зарегистрировано');
  if (draft.folder !== SITE_FOLDER) throw new Error('Разрешена только папка «Обращения с сайта»');
  const known = new Set(draft.files.map((file) => file.id));
  const doc = registerDocument(state, { ...input, files: [...draft.files, ...input.files.filter((file) => !known.has(file.id))] }, actor, today);
  draft.status = 'registered';
  draft.mailId = doc.id;
  log(doc, actor, 'Зарегистрировано письмо из папки «Обращения с сайта»', draft.subject);
  return doc;
}

export function assignDocument(
  state: OfficeState,
  id: string,
  input: { assignee: string; coAssignees: string[]; task: string; due: string; changeReason: string },
  actor: ActorId,
  allowed?: string[],
): OfficeDoc {
  assertClerk(actor);
  const doc = docOf(state, id);
  if (doc.direction !== 'incoming' || ['sent', 'closed'].includes(doc.flow)) throw new Error('Назначение недоступно на этом этапе');
  if (doc.answerOutgoingId) throw new Error('Сначала верните утверждённый ответ на доработку');
  const people = allowed ?? ASSIGNEES.map((item) => item.id);
  if (!people.includes(input.assignee)) throw new Error('Выберите исполнителя');
  if (clean(input.task).length < 5) throw new Error('Укажите поручение');
  if (!iso(input.due) || input.due < doc.date) throw new Error('Укажите срок не раньше даты регистрации');
  if (doc.due && doc.due !== input.due && clean(input.changeReason).length < 5) {
    throw new Error('Укажите причину изменения первоначального срока');
  }
  const coAssignees = input.coAssignees.filter((item) => item !== input.assignee && people.includes(item));
  const previous = doc.assignee;
  doc.assignee = input.assignee;
  doc.coAssignees = coAssignees;
  doc.task = clean(input.task);
  doc.due = input.due;
  doc.requiresAnswer = true;
  doc.flow = doc.flow === 'revision' || doc.flow === 'review' ? doc.flow : 'assigned';
  if (doc.flow === 'assigned') doc.status = 'Назначен исполнитель';
  log(doc, actor, previous && previous !== input.assignee ? 'Исполнитель изменён' : 'Документ направлен исполнителю', doc.task);
  return doc;
}

function editableCard(doc: OfficeDoc) {
  if (['sent', 'closed'].includes(doc.flow)) throw new Error('На этом этапе реквизиты уже не меняются');
  if (doc.direction === 'incoming' && doc.answerOutgoingId) throw new Error('Реквизиты входящего меняются до оформления ответа');
  if (doc.direction === 'outgoing' && doc.flow !== 'draft') throw new Error('Реквизиты исходящего меняются в оформлении');
}

export function clarifyKind(state: OfficeState, id: string, kind: string, actor: ActorId): OfficeDoc {
  assertClerk(actor);
  const doc = docOf(state, id);
  editableCard(doc);
  if (!DOCUMENT_KINDS.includes(kind)) throw new Error('Выберите вид документа');
  doc.documentKind = kind;
  log(doc, actor, 'Уточнён вид документа', kind);
  return doc;
}

export function clarifyCorrespondent(
  state: OfficeState,
  id: string,
  input: { correspondentId: string; party: string },
  actor: ActorId,
): OfficeDoc {
  assertClerk(actor);
  const doc = docOf(state, id);
  editableCard(doc);
  const party = clean(input.party);
  if (party.length < 2) throw new Error('Укажите корреспондента');
  const row = correspondentById(state, input.correspondentId);
  doc.correspondentId = row?.id ?? '';
  doc.party = party;
  log(doc, actor, 'Уточнён корреспондент', party);
  return doc;
}

export function clarifyReply(state: OfficeState, id: string, input: { replyChannel: string; address: string }, actor: ActorId): OfficeDoc {
  assertClerk(actor);
  const doc = docOf(state, id);
  if (doc.direction !== 'incoming' || ['sent', 'closed'].includes(doc.flow) || doc.answerOutgoingId) {
    throw new Error('Способ ответа входящего меняется до оформления');
  }
  if (!REPLY_CHANNELS.includes(input.replyChannel as (typeof REPLY_CHANNELS)[number])) throw new Error('Выберите способ ответа');
  doc.replyChannel = input.replyChannel;
  doc.address = clean(input.address);
  log(doc, actor, 'Уточнены способ и адрес ответа', doc.replyChannel);
  return doc;
}

export function attachMaterials(state: OfficeState, id: string, files: OfficeFile[], actor: ActorId): OfficeDoc {
  assertClerk(actor);
  const doc = docOf(state, id);
  if (doc.direction !== 'incoming' || ['sent', 'closed'].includes(doc.flow) || doc.answerOutgoingId) {
    throw new Error('Скан прикладывается к входящему до оформления ответа');
  }
  if (!files.length) throw new Error('Выберите файл');
  if (doc.files.length + files.length > 20) throw new Error('К обращению уже приложено 20 файлов');
  doc.files.push(...files);
  log(doc, actor, 'Приложены материалы', files.map((file) => file.name).join(', '));
  return doc;
}

export function takeDocument(state: OfficeState, id: string, actor: ActorId, staffId = ''): OfficeDoc {
  const doc = docOf(state, id);
  if (doc.assignee !== (staffId || actor) || !['assigned', 'revision'].includes(doc.flow)) {
    throw new Error('Принять обращение может назначенный исполнитель');
  }
  doc.flow = doc.flow === 'revision' ? 'revision' : 'inwork';
  doc.status = doc.flow === 'revision' ? 'Проект на доработке' : 'В работе';
  log(doc, actor, 'Принято в работу');
  return doc;
}

export function saveDraft(state: OfficeState, id: string, input: { text: string; files: OfficeFile[] }, actor: ActorId, staffId = ''): OfficeDoc {
  const doc = docOf(state, id);
  if (doc.assignee !== (staffId || actor) || !['assigned', 'inwork', 'revision'].includes(doc.flow)) {
    throw new Error('Проект готовит назначенный исполнитель');
  }
  const files = mergeDraftFiles(doc.draftFiles, input.files);
  if (wordFiles(files).length > 1) throw new Error('Выберите один Word как проект ответа');
  if (!clean(input.text) && files.length === 0) throw new Error('Добавьте комментарий или файл проекта');
  doc.draftText = clean(input.text);
  doc.draftFiles = files;
  if (doc.flow !== 'revision') {
    doc.flow = 'inwork';
    doc.status = 'Готовится проект Word';
  }
  log(doc, actor, 'Рабочий проект исполнителя сохранён');
  return doc;
}

function mergeDraftFiles(current: OfficeFile[], fresh: OfficeFile[]): OfficeFile[] {
  const incomingWords = wordFiles(fresh);
  const kept = incomingWords.length ? current.filter((file) => file.kind !== 'word') : current;
  return [...kept, ...fresh].slice(0, 10);
}

export function submitProject(state: OfficeState, id: string, actor: ActorId, staffId = ''): OfficeDoc {
  const doc = docOf(state, id);
  if (doc.assignee !== (staffId || actor) || !['assigned', 'inwork', 'revision'].includes(doc.flow)) {
    throw new Error('Проект готовит назначенный исполнитель');
  }
  if (wordFiles(doc.draftFiles).length !== 1) {
    throw new Error('Для передачи делопроизводителю приложите один проект ответа в Word (.docx или .doc)');
  }
  doc.versions.push({
    id: `ver-${doc.versions.length + 1}`,
    text: doc.draftText,
    files: doc.draftFiles,
    at: new Date().toISOString(),
  });
  doc.draftText = '';
  doc.draftFiles = [];
  doc.returnNote = '';
  doc.flow = 'review';
  doc.status = 'Проект Word передан делопроизводителю';
  log(doc, actor, 'Проект Word передан делопроизводителю', `Версия ${doc.versions.length}`);
  return doc;
}

export function returnProject(state: OfficeState, id: string, note: string, actor: ActorId): OfficeDoc {
  assertClerk(actor);
  const doc = docOf(state, id);
  if (doc.flow !== 'review') throw new Error('Проект ещё не передан делопроизводителю');
  if (clean(note).length < 5) throw new Error('Напишите замечание к проекту');
  doc.returnNote = clean(note);
  doc.flow = 'revision';
  doc.status = 'Проект возвращён на доработку';
  log(doc, actor, 'Проект возвращён исполнителю', doc.returnNote);
  return doc;
}

export function acceptProject(state: OfficeState, id: string, actor: ActorId, today: string): OfficeDoc {
  assertClerk(actor);
  const incoming = docOf(state, id);
  if (incoming.direction !== 'incoming' || incoming.flow !== 'review') throw new Error('Проект ещё не передан делопроизводителю');
  if (incoming.answerOutgoingId) throw new Error('Исходящий по этому проекту уже создан');
  const version = incoming.versions.at(-1);
  if (!version) throw new Error('Версия проекта не найдена');
  const correspondent = correspondentById(state, incoming.correspondentId);
  const outgoing = blankDoc({
    id: nextId(state, 'doc'),
    number: nextNumber(state, 'outgoing', today),
    date: today,
    direction: 'outgoing',
    documentKind: replyKind(incoming.documentKind),
    party: incoming.party,
    correspondentId: incoming.correspondentId,
    subject: incoming.subject,
    channel: incoming.replyChannel || correspondent?.preferredChannel || 'Почта России',
    replyChannel: incoming.replyChannel || correspondent?.preferredChannel || 'Почта России',
    address: incoming.address || correspondent?.postal || correspondent?.handover || '',
    flow: 'preparing',
    status: 'Требуется оформить и подписать ответ',
    incomingId: incoming.id,
    files: version.files.filter((file) => file.kind === 'word'),
  });
  incoming.answerOutgoingId = outgoing.id;
  incoming.flow = 'preparing';
  incoming.status = 'Принят в оформление';
  state.docs.unshift(outgoing);
  log(incoming, actor, 'Проект принят в оформление', outgoing.number);
  log(outgoing, actor, 'Исходящий создан по входящему', incoming.number);
  return outgoing;
}

function replyKind(kind: string): string {
  if (kind === 'Исковое заявление') return 'Отзыв на иск';
  if (kind === 'Запрос' || kind === 'Требование') return 'Ответ на запрос';
  return 'Ответ на обращение';
}

export function saveOutgoing(
  state: OfficeState,
  id: string,
  input: { replyChannel: string; address: string; signerId: string },
  actor: ActorId,
): OfficeDoc {
  assertClerk(actor);
  const doc = docOf(state, id);
  if (doc.direction !== 'outgoing' || !['draft', 'preparing', 'approved'].includes(doc.flow)) {
    throw new Error('Реквизиты исходящего уже нельзя изменить');
  }
  if (!REPLY_CHANNELS.includes(input.replyChannel as (typeof REPLY_CHANNELS)[number])) throw new Error('Выберите способ ответа');
  if (!SIGNERS.some((item) => item.id === input.signerId)) throw new Error('Выберите подписанта');
  if (doc.signerId && doc.signerId !== input.signerId) {
    doc.letterhead = false;
    doc.files = doc.files.filter((file) => file.kind !== 'scan');
    doc.flow = 'preparing';
    doc.status = 'Требуется оформить и подписать ответ';
  }
  doc.replyChannel = input.replyChannel;
  doc.channel = input.replyChannel;
  doc.address = clean(input.address);
  doc.signerId = input.signerId;
  const incoming = findDoc(state, doc.incomingId);
  if (incoming) {
    incoming.replyChannel = doc.replyChannel;
    incoming.address = doc.address;
  }
  log(doc, actor, 'Уточнены способ ответа, адрес и подписант', signerTitle(doc.signerId));
  return doc;
}

export function markLetterhead(state: OfficeState, id: string, actor: ActorId): OfficeDoc {
  assertClerk(actor);
  const doc = docOf(state, id);
  if (doc.direction !== 'outgoing' || !['draft', 'preparing', 'approved'].includes(doc.flow)) {
    throw new Error('Бланк оформляется до отправки');
  }
  if (!doc.signerId) throw new Error('Сначала выберите подписанта');
  if (wordFiles(doc.files).length !== 1) throw new Error('В исходящем нет проекта Word');
  doc.letterhead = true;
  doc.status = doc.files.some((file) => file.kind === 'scan') ? 'Готов к отправке' : 'Word оформлен на бланке';
  if (doc.files.some((file) => file.kind === 'scan')) doc.flow = 'approved';
  log(doc, actor, 'Word оформлен на фирменном бланке');
  return doc;
}

export function applyLetterhead(state: OfficeState, id: string, file: OfficeFile, body: string, actor: ActorId): OfficeDoc {
  const text = clean(body);
  if (text.length < 5) throw new Error('Укажите текст ответа');
  if (file.kind !== 'word') throw new Error('На бланке сохраняется документ Word');
  const doc = docOf(state, id);
  doc.letterBody = text;
  doc.files = [...doc.files.filter((item) => item.kind !== 'word'), file];
  return markLetterhead(state, id, actor);
}

export function attachScan(state: OfficeState, id: string, files: OfficeFile[], actor: ActorId): OfficeDoc {
  assertClerk(actor);
  const doc = docOf(state, id);
  if (doc.direction !== 'outgoing' || !['draft', 'preparing', 'approved', 'deliveryFailed'].includes(doc.flow)) {
    throw new Error('Подписанный скан прикладывается к исходящему до отправки');
  }
  if (!files.length || files.some((file) => file.kind !== 'scan')) throw new Error('Подписанный ответ нужен в PDF или в виде скана, не Word');
  if (!doc.letterhead) throw new Error('Сначала оформите Word на фирменном бланке');
  if (!doc.signerId) throw new Error('Выберите подписанта');
  doc.files = [...doc.files.filter((file) => file.kind !== 'scan'), ...files];
  doc.flow = 'approved';
  doc.status = 'Готов к отправке';
  log(doc, actor, 'Приложен подписанный скан', files.map((file) => file.name).join(', '));
  return doc;
}

export interface SmtpProof {
  messageId: string;
  result: 'accepted' | 'uncertain';
}

export function sendOutgoing(
  state: OfficeState,
  id: string,
  input: { date: string; channel: string },
  actor: ActorId,
  today: string,
  proof?: SmtpProof,
): OfficeDoc {
  assertClerk(actor);
  const doc = docOf(state, id);
  if (doc.smtpMessageId && doc.flow === 'sent' && input.channel === 'Электронная почта') return doc;
  if (doc.direction !== 'outgoing' || doc.flow !== 'approved') throw new Error('Сначала оформите бланк и приложите подписанный скан');
  if (!doc.letterhead || !doc.signerId || !doc.files.some((file) => file.kind === 'scan')) {
    throw new Error('Нужны бланк, подписант и подписанный скан');
  }
  if (!REPLY_CHANNELS.includes(input.channel as (typeof REPLY_CHANNELS)[number])) throw new Error('Выберите способ ответа');
  if (!iso(input.date) || input.date > today || input.date < doc.date) throw new Error('Проверьте дату отправки');
  const incoming = findDoc(state, doc.incomingId);
  if (input.channel === 'Электронная почта') {
    if (!proof?.messageId) throw new Error('Ответ по электронной почте отправляет сервер с официального адреса');
    if (!clean(doc.address).includes('@')) throw new Error('Укажите адрес электронной почты');
    doc.channel = input.channel;
    doc.smtpMessageId = proof.messageId;
    doc.smtpResult = proof.result;
    if (proof.result === 'uncertain') {
      doc.delivery = { result: 'failed', note: 'Результат передачи почтовому серверу не подтверждён. Нужна сверка, повтор сам не отправляется.' };
      doc.flow = 'deliveryFailed';
      doc.status = 'Результат отправки не подтверждён';
      if (incoming) {
        incoming.flow = 'deliveryFailed';
        incoming.status = 'Результат отправки не подтверждён';
        log(incoming, actor, 'Результат отправки не подтверждён', doc.number);
      }
      log(doc, actor, 'Результат отправки не подтверждён', proof.messageId);
      return doc;
    }
    doc.dispatch = { date: input.date, channel: input.channel };
    doc.delivery = null;
    doc.flow = 'sent';
    doc.status = 'Передано почтовому серверу';
    if (incoming) {
      incoming.flow = 'sent';
      incoming.status = 'Ответ передан на почту';
      log(incoming, actor, 'Ответ передан на почту', doc.number);
    }
    log(doc, actor, 'Передано почтовому серверу', proof.messageId);
    return doc;
  }
  doc.channel = input.channel;
  doc.dispatch = { date: input.date, channel: input.channel };
  doc.delivery = null;
  doc.flow = 'sent';
  doc.status = 'Отправлено';
  if (incoming) {
    incoming.flow = 'sent';
    incoming.status = 'Ответ отправлен';
    log(incoming, actor, 'Ответ отправлен', doc.number);
  }
  log(doc, actor, 'Отправка зафиксирована', `${input.channel} · ${input.date}`);
  return doc;
}

export function recordDelivery(state: OfficeState, id: string, input: { result: 'delivered' | 'failed'; note: string }, actor: ActorId): OfficeDoc {
  assertClerk(actor);
  const doc = docOf(state, id);
  if (doc.direction !== 'outgoing' || doc.flow !== 'sent' || !doc.dispatch) throw new Error('Сначала зафиксируйте отправку');
  const incoming = findDoc(state, doc.incomingId);
  if (input.result === 'delivered') {
    doc.delivery = { result: 'delivered', note: clean(input.note) };
    doc.flow = 'closed';
    doc.status = 'Доставлено';
    if (incoming) {
      incoming.flow = 'closed';
      incoming.status = 'Ответ доставлен';
      log(incoming, actor, 'Доставка подтверждена', doc.number);
    }
    log(doc, actor, 'Доставка подтверждена', doc.delivery.note);
    return doc;
  }
  if (clean(input.note).length < 5) throw new Error('Укажите, почему письмо не доставлено');
  doc.delivery = { result: 'failed', note: clean(input.note) };
  doc.flow = 'deliveryFailed';
  doc.status = 'Не доставлено';
  if (incoming) {
    incoming.flow = 'deliveryFailed';
    incoming.status = 'Ответ не доставлен';
    log(incoming, actor, 'Доставка не состоялась', doc.delivery.note);
  }
  log(doc, actor, 'Доставка не состоялась', doc.delivery.note);
  return doc;
}

export function confirmSentMail(state: OfficeState, id: string, messageId: string, actor: ActorId): OfficeDoc {
  assertClerk(actor);
  const doc = docOf(state, id);
  if (doc.direction !== 'outgoing' || doc.channel !== 'Электронная почта' || !doc.smtpMessageId) {
    throw new Error('Сверяется только электронная отправка');
  }
  if (doc.smtpMessageId !== messageId) throw new Error('Идентификатор письма не совпал');
  if (doc.flow === 'sent' && doc.smtpResult === 'accepted') return doc;
  if (doc.smtpResult !== 'uncertain') throw new Error('Сверка нужна, когда результат отправки не подтверждён');
  const incoming = findDoc(state, doc.incomingId);
  doc.smtpResult = 'accepted';
  doc.delivery = null;
  doc.dispatch = doc.dispatch ?? { date: doc.date, channel: doc.channel };
  doc.flow = 'sent';
  doc.status = 'Передано почтовому серверу';
  if (incoming) {
    incoming.flow = 'sent';
    incoming.status = 'Ответ передан на почту';
    log(incoming, actor, 'Сверка: письмо есть в отправленных', doc.number);
  }
  log(doc, actor, 'Сверка: письмо есть в отправленных', messageId);
  return doc;
}

export function returnMailBounce(state: OfficeState, id: string, actor: ActorId): OfficeDoc {
  assertClerk(actor);
  const doc = docOf(state, id);
  if (doc.direction !== 'outgoing' || doc.channel !== 'Электронная почта' || !doc.smtpMessageId) {
    throw new Error('Возврат относится к электронной отправке');
  }
  const note = 'Почтовый сервер вернул письмо. Нужна повторная отправка.';
  if (doc.flow === 'deliveryFailed' && doc.status === 'Почта вернула письмо') return doc;
  const incoming = findDoc(state, doc.incomingId);
  doc.delivery = { result: 'failed', note };
  doc.flow = 'deliveryFailed';
  doc.status = 'Почта вернула письмо';
  if (incoming) {
    incoming.flow = 'deliveryFailed';
    incoming.status = 'Ответ не доставлен';
    log(incoming, actor, 'Почта вернула письмо', doc.number);
  }
  log(doc, actor, 'Почта вернула письмо', note);
  return doc;
}

export function retrySend(state: OfficeState, id: string, reason: string, actor: ActorId): OfficeDoc {
  assertClerk(actor);
  const doc = docOf(state, id);
  if (doc.direction !== 'outgoing' || doc.flow !== 'deliveryFailed') throw new Error('Повтор доступен для недоставленного письма');
  if (clean(reason).length < 5) throw new Error('Укажите основание повторной отправки');
  if (doc.dispatch) doc.dispatchHistory.push({ ...doc.dispatch, note: doc.delivery?.note || '' });
  doc.dispatch = null;
  doc.delivery = null;
  doc.smtpMessageId = '';
  doc.smtpResult = '';
  doc.flow = 'approved';
  doc.status = 'Готов к повторной отправке';
  const incoming = findDoc(state, doc.incomingId);
  if (incoming) {
    incoming.flow = 'approved';
    incoming.status = 'Требуется повторная отправка';
    log(incoming, actor, 'Назначена повторная отправка', clean(reason));
  }
  log(doc, actor, 'Назначена повторная отправка', clean(reason));
  return doc;
}

export function addCorrespondent(
  state: OfficeState,
  input: { name: string; group: string; email: string; postal: string; handover: string; preferredChannel: string },
  actor: ActorId,
): Correspondent {
  assertClerk(actor);
  const name = clean(input.name);
  if (name.length < 2) throw new Error('Укажите наименование корреспондента');
  if (state.correspondents.some((item) => item.name.toLocaleLowerCase('ru') === name.toLocaleLowerCase('ru'))) {
    throw new Error('Такой корреспондент уже есть');
  }
  const created: Correspondent = {
    id: `custom-${state.correspondents.length + 1}`,
    name,
    group: clean(input.group) || 'Другие организации',
    email: clean(input.email),
    postal: clean(input.postal),
    handover: clean(input.handover),
    preferredChannel: input.preferredChannel || 'Почта России',
  };
  state.correspondents.push(created);
  return created;
}

const REQUEST_ROLES: ActorId[] = ['clerk', 'director', 'executor', 'lawyer', 'tech'];

export function createRequest(
  state: OfficeState,
  input: { title: string; description: string; recipient: string; due: string; context: string },
  actor: ActorId,
  today: string,
  staffId = '',
  allowed?: string[],
): OfficeRequest {
  if (!clean(input.title) || !clean(input.description)) throw new Error('Заполните тему и текст запроса');
  if (!iso(input.due) || input.due < today) throw new Error('Укажите срок ответа не раньше сегодня');
  const named = Boolean(allowed?.includes(input.recipient));
  if (named) {
    if (input.recipient === staffId) throw new Error('Выберите другого получателя');
  } else if (!REQUEST_ROLES.includes(input.recipient as ActorId) || input.recipient === actor) {
    throw new Error('Выберите другого получателя');
  }
  const request: OfficeRequest = {
    id: nextId(state, 'rq'),
    title: clean(input.title),
    description: clean(input.description),
    sender: actor,
    senderStaffId: staffId,
    recipient: named ? 'executor' : (input.recipient as ActorId),
    recipientStaffId: named ? input.recipient : '',
    due: input.due,
    status: 'Ожидает ответа',
    reply: '',
    context: clean(input.context),
  };
  state.requests.unshift(request);
  return request;
}

export function replyRequest(state: OfficeState, id: string, reply: string, actor: ActorId, staffId = ''): OfficeRequest {
  const request = state.requests.find((item) => item.id === id);
  if (!request) throw new Error('Запрос не найден');
  const mine = request.recipientStaffId ? request.recipientStaffId === staffId : request.recipient === actor;
  if (!mine) throw new Error('Отвечает получатель запроса');
  if (clean(reply).length < 5) throw new Error('Напишите ответ');
  request.reply = clean(reply);
  request.status = 'Ответ предоставлен';
  return request;
}

export function acceptRequest(state: OfficeState, id: string, actor: ActorId, staffId = ''): OfficeRequest {
  const request = state.requests.find((item) => item.id === id);
  if (!request) throw new Error('Запрос не найден');
  const mine = request.senderStaffId ? request.senderStaffId === staffId : request.sender === actor;
  if (!mine || request.status !== 'Ответ предоставлен') throw new Error('Принять ответ может автор запроса');
  request.status = 'Ответ принят';
  return request;
}

export function returnRequest(state: OfficeState, id: string, actor: ActorId, staffId = ''): OfficeRequest {
  const request = state.requests.find((item) => item.id === id);
  if (!request) throw new Error('Запрос не найден');
  const mine = request.senderStaffId ? request.senderStaffId === staffId : request.sender === actor;
  if (!mine || request.status !== 'Ответ предоставлен') throw new Error('Вернуть на доработку может автор запроса');
  request.status = 'На доработке';
  return request;
}

function seedDoc(partial: Partial<OfficeDoc> & Pick<OfficeDoc, 'id' | 'number' | 'date' | 'direction' | 'party' | 'subject' | 'flow' | 'status'>): OfficeDoc {
  return blankDoc(partial);
}

export function createSeed(): OfficeState {
  const scan = (id: string, name: string): OfficeFile => ({ id, name, size: 180000, kind: 'scan' });
  const word = (id: string, name: string): OfficeFile => ({ id, name, size: 42000, kind: 'word' });
  const incomingReview = seedDoc({
    id: 'in-review',
    number: 'ВХ-2026-0001',
    date: '2026-11-20',
    direction: 'incoming',
    documentKind: 'Запрос',
    party: 'ГЖИ',
    correspondentId: 'gji',
    subject: 'Запрос сведений по демонстрационному дому',
    externalNumber: '01-12/145',
    externalDate: '2026-11-18',
    replyChannel: 'Почта России',
    address: 'г. Краснодар, демонстрационный адрес ГЖИ',
    requiresAnswer: true,
    due: '2026-11-28',
    flow: 'review',
    status: 'Проект Word передан делопроизводителю',
    assignee: 'executor',
    task: 'Подготовить ответ по существу запроса',
    files: [scan('scan-review', 'zapros-gji.pdf')],
    versions: [{ id: 'ver-review', text: 'Сведения подготовлены.', files: [word('word-review', 'otvet-gji.docx')], at: '2026-11-27T09:00:00.000Z' }],
  });
  const incomingWork = seedDoc({
    id: 'in-work',
    number: 'ВХ-2026-0002',
    date: '2026-11-26',
    direction: 'incoming',
    documentKind: 'Заявление',
    party: 'Демонстрационный собственник, кв. 12',
    correspondentId: 'owners',
    subject: 'Протечка стояка в демонстрационном доме',
    requiresAnswer: true,
    due: '2026-12-08',
    flow: 'inwork',
    status: 'В работе',
    assignee: 'executor',
    coAssignees: ['tech'],
    task: 'Проверить обращение и подготовить проект ответа',
    replyChannel: 'Электронная почта',
    address: 'owner@example.invalid',
    files: [scan('scan-work', 'zayavlenie.pdf')],
  });
  const incomingNew = seedDoc({
    id: 'in-new',
    number: 'ВХ-2026-0003',
    date: '2026-12-01',
    direction: 'incoming',
    documentKind: 'Предписание',
    party: 'УЖВ',
    correspondentId: 'uzhv',
    subject: 'Предписание об устранении замечаний',
    requiresAnswer: true,
    due: '',
    flow: 'registered',
    status: 'Зарегистрировано',
    files: [scan('scan-new', 'predpisanie.pdf')],
  });
  const incomingRevision = seedDoc({
    id: 'in-revision',
    number: 'ВХ-2026-0004',
    date: '2026-11-21',
    direction: 'incoming',
    documentKind: 'Жалоба',
    party: 'Демонстрационный собственник, кв. 4',
    correspondentId: 'owners',
    subject: 'Жалоба на температуру отопления',
    requiresAnswer: true,
    due: '2026-12-02',
    flow: 'revision',
    status: 'Проект возвращён на доработку',
    assignee: 'executor',
    task: 'Уточнить период и приложить акт',
    returnNote: 'Добавьте период, за который подтверждается температура.',
    files: [scan('scan-revision', 'zhaloba.pdf')],
    versions: [{ id: 'ver-revision', text: 'Черновик без периода.', files: [word('word-revision', 'otvet-otoplenie.docx')], at: '2026-11-29T09:00:00.000Z' }],
  });
  const outgoingPrep = seedDoc({
    id: 'out-prep',
    number: 'ИСХ-2026-0001',
    date: '2026-11-25',
    direction: 'outgoing',
    documentKind: 'Ответ на запрос',
    party: 'Прокуратура Прикубанского административного округа г. Краснодара',
    correspondentId: 'prosecutor-prikuban',
    subject: 'Ответ на запрос о содержании дома',
    replyChannel: 'Почта России',
    address: 'г. Краснодар, демонстрационный адрес прокуратуры',
    flow: 'preparing',
    status: 'Требуется оформить и подписать ответ',
    incomingId: 'in-prep',
    signerId: 'director',
    files: [word('word-prep', 'otvet-prokuratura.docx')],
  });
  const incomingPrep = seedDoc({
    id: 'in-prep',
    number: 'ВХ-2026-0005',
    date: '2026-11-22',
    direction: 'incoming',
    documentKind: 'Запрос',
    party: 'Прокуратура Прикубанского административного округа г. Краснодара',
    correspondentId: 'prosecutor-prikuban',
    subject: 'Запрос о содержании дома',
    requiresAnswer: true,
    due: '2026-12-04',
    flow: 'preparing',
    status: 'Принят в оформление',
    assignee: 'lawyer',
    task: 'Подготовить правовую справку',
    answerOutgoingId: 'out-prep',
    files: [scan('scan-prep', 'zapros-prokuratura.pdf')],
  });
  const outgoingSend = seedDoc({
    id: 'out-send',
    number: 'ИСХ-2026-0002',
    date: '2026-11-27',
    direction: 'outgoing',
    documentKind: 'Ответ на обращение',
    party: 'Краснодар Водоканал',
    correspondentId: 'vodokanal',
    subject: 'Ответ о сроке промывки',
    replyChannel: 'Нарочно',
    address: 'канцелярия Краснодар Водоканал',
    flow: 'approved',
    status: 'Готов к отправке',
    incomingId: 'in-send',
    signerId: 'engineer',
    letterhead: true,
    files: [word('word-send', 'otvet-vodokanal.docx'), scan('scan-send', 'otvet-vodokanal-podpis.pdf')],
  });
  const incomingSend = seedDoc({
    id: 'in-send',
    number: 'ВХ-2026-0006',
    date: '2026-11-24',
    direction: 'incoming',
    documentKind: 'Заявление',
    party: 'Краснодар Водоканал',
    correspondentId: 'vodokanal',
    subject: 'Сообщение о сроке промывки',
    requiresAnswer: true,
    due: '2026-12-06',
    flow: 'preparing',
    status: 'Ожидает отправки',
    assignee: 'tech',
    answerOutgoingId: 'out-send',
    files: [scan('scan-send-in', 'soobshchenie.pdf')],
  });
  const outgoingFailed = seedDoc({
    id: 'out-failed',
    number: 'ИСХ-2026-0003',
    date: '2026-11-18',
    direction: 'outgoing',
    documentKind: 'Ответ на запрос',
    party: 'НЭСК',
    correspondentId: 'nesk',
    subject: 'Ответ по освещению подъезда',
    replyChannel: 'Почта России',
    address: 'г. Краснодар, демонстрационный адрес НЭСК',
    flow: 'deliveryFailed',
    status: 'Не доставлено',
    incomingId: 'in-failed',
    signerId: 'director',
    letterhead: true,
    files: [word('word-failed', 'otvet-nesk.docx'), scan('scan-failed', 'otvet-nesk-podpis.pdf')],
    dispatch: { date: '2026-11-19', channel: 'Почта России' },
    delivery: { result: 'failed', note: 'Письмо вернулось: адресат не найден' },
  });
  const incomingFailed = seedDoc({
    id: 'in-failed',
    number: 'ВХ-2026-0007',
    date: '2026-11-16',
    direction: 'incoming',
    documentKind: 'Запрос',
    party: 'НЭСК',
    correspondentId: 'nesk',
    subject: 'Запрос по освещению подъезда',
    requiresAnswer: true,
    due: '2026-11-25',
    flow: 'deliveryFailed',
    status: 'Ответ не доставлен',
    assignee: 'executor',
    answerOutgoingId: 'out-failed',
    files: [scan('scan-failed-in', 'zapros-nesk.pdf')],
  });
  const outgoingClosed = seedDoc({
    id: 'out-closed',
    number: 'ИСХ-2026-0004',
    date: '2026-11-12',
    direction: 'outgoing',
    documentKind: 'Ответ на обращение',
    party: 'Демонстрационный собственник, кв. 28',
    correspondentId: 'owners',
    subject: 'Ответ по протечке крыши',
    replyChannel: 'Электронная почта',
    address: 'owner28@example.invalid',
    flow: 'closed',
    status: 'Доставлено',
    incomingId: 'in-closed',
    signerId: 'director',
    letterhead: true,
    files: [word('word-closed', 'otvet-krysha.docx'), scan('scan-closed', 'otvet-krysha-podpis.pdf')],
    dispatch: { date: '2026-11-14', channel: 'Почта России' },
    delivery: { result: 'delivered', note: 'Вручено' },
  });
  const incomingClosed = seedDoc({
    id: 'in-closed',
    number: 'ВХ-2026-0008',
    date: '2026-11-10',
    direction: 'incoming',
    documentKind: 'Заявление',
    party: 'Демонстрационный собственник, кв. 28',
    correspondentId: 'owners',
    subject: 'Протечка крыши',
    requiresAnswer: true,
    due: '2026-11-20',
    flow: 'closed',
    status: 'Ответ доставлен',
    assignee: 'executor',
    answerOutgoingId: 'out-closed',
    files: [scan('scan-closed-in', 'zayavlenie-krysha.pdf')],
  });
  return {
    docs: [
      incomingNew,
      incomingWork,
      incomingRevision,
      incomingReview,
      incomingPrep,
      outgoingPrep,
      incomingSend,
      outgoingSend,
      incomingFailed,
      outgoingFailed,
      incomingClosed,
      outgoingClosed,
    ],
    correspondents: BUILTIN_CORRESPONDENTS.map((item) => ({ ...item })),
    siteDrafts: [],
    requests: [
      {
        id: 'rq-1',
        title: 'Срок промывки по дому',
        description: 'Нужна дата, которую можно указать в ответе Краснодар Водоканалу.',
        sender: 'clerk',
        recipient: 'executor',
        due: '2026-12-03',
        status: 'Ожидает ответа',
        reply: '',
        context: 'ВХ-2026-0006',
      },
      {
        id: 'rq-2',
        title: 'Подтвердить исполнителя по предписанию',
        description: 'Кто готовит ответ на предписание УЖВ.',
        sender: 'director',
        recipient: 'clerk',
        due: '2026-12-02',
        status: 'Ожидает ответа',
        reply: '',
        context: 'ВХ-2026-0003',
      },
    ],
  };
}
