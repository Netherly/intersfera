// Демонстрация доступа в этом браузере. Рабочие пользователи и роли живут отдельно, в базе.

export type AccessActor = 'owner' | 'director';
export type AccountStatus = 'pending' | 'active' | 'blocked' | 'rejected' | 'dismissed';

export const REQUEST_POSITIONS = {
  arb: 'Юрист по арбитражным делам',
  debt: 'Юрист по взысканию задолженности',
  engineer: 'Главный инженер',
  techclerk: 'Делопроизводитель технического отдела',
  accountant: 'Бухгалтер',
  secretary: 'Делопроизводитель',
  kashuba: 'Инженер по эксплуатации',
  resident1: 'Специалист по работе с населением · участок 1',
  resident2: 'Специалист по работе с населением · участок 2',
  cleaning: 'Специалист службы клининга',
} as const;

export type RequestPosition = keyof typeof REQUEST_POSITIONS;

export const STATUS_LABEL: Record<AccountStatus, string> = {
  pending: 'Новая заявка',
  active: 'Доступ открыт',
  blocked: 'Отключён',
  rejected: 'Отклонена',
  dismissed: 'Уволен · доступ закрыт',
};

export interface AccountEvent {
  at: string;
  event: string;
  text: string;
  actorName: string;
  actorUserId: string;
}

export interface AccessAccount {
  id: string;
  number: string;
  fullName: string;
  login: string;
  email: string;
  requestedPosition: string;
  position: string;
  status: AccountStatus;
  sessionVersion: number;
  passwordSet?: boolean;
  registeredAt: string;
  approvedAt: string;
  blockedAt: string;
  blockReason: string;
  dismissedAt: string;
  history: AccountEvent[];
}

export interface AccessSession {
  id: string;
  userId: string;
  position: string;
  version: number;
  startedAt: string;
  device: string;
  endedAt: string;
  revokedAt: string;
  reason: string;
}

export interface AuditEvent {
  at: string;
  event: string;
  detail: string;
  userId: string;
  actorName: string;
  actorUserId: string;
  actorPosition: string;
}

export interface Emergency {
  active: boolean;
  authority: AccessActor;
  startedAt: string;
  startedByName: string;
  startedByUserId: string;
  reason: string;
  revoked: number;
  restoredAt: string;
}

export interface PositionChange {
  position: string;
  from: string;
  to: string;
  reason: string;
  actorName: string;
  at: string;
}

export interface AccessPosition {
  code: string;
  title: string;
  workplace: string;
  system: boolean;
  active: boolean;
  sort: number;
}

export interface AccessWorkplace {
  id: string;
  label: string;
}

export interface AccessState {
  rev: number;
  users: AccessAccount[];
  sessions: AccessSession[];
  audit: AuditEvent[];
  emergency: Emergency | null;
  emergencyHistory: Emergency[];
  positionHistory: PositionChange[];
  positions: AccessPosition[];
  workplaces: AccessWorkplace[];
}

export const POSITION_ROWS = ['director', ...Object.keys(REQUEST_POSITIONS)] as const;

export interface RegisterInput {
  surname: string;
  givenName: string;
  middle: string;
  login: string;
  email: string;
  requestedPosition: string;
}

export interface ApproveInput {
  position: string;
  reason: string;
  replace: boolean;
}

const LOGIN = /^[a-z0-9][a-z0-9._-]{2,63}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function positionTitle(id: string, catalog?: { code: string; title: string }[]): string {
  const known = catalog?.find((item) => item.code === id)?.title;
  if (known) return known;
  if (id === 'director') return 'Исполнительный директор';
  if (id === 'owner') return 'Владелец платформы';
  if (id in REQUEST_POSITIONS) return REQUEST_POSITIONS[id as RequestPosition];
  return 'Должность не выбрана';
}

export function peopleOn(state: AccessState, position: string): AccessAccount[] {
  return state.users.filter((user) => user.position === position && user.status === 'active');
}

export function accessTime(iso: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('ru-RU', {
    timeZone: 'Europe/Moscow',
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date);
}

export function activeOn(state: AccessState, position: string): AccessAccount | undefined {
  return state.users.find((user) => user.position === position && user.status === 'active');
}

export function findAccount(state: AccessState, id: string): AccessAccount | undefined {
  return state.users.find((user) => user.id === id);
}

export function statusText(state: AccessState, user: AccessAccount): string {
  if (state.emergency?.active && user.status === 'active' && user.position !== 'owner') return 'Временно приостановлен';
  return STATUS_LABEL[user.status];
}

export function canDisable(user: AccessAccount, actor: AccessActor): boolean {
  if (user.status !== 'active' || user.position === 'owner') return false;
  if (user.position === 'director') return actor === 'owner';
  return true;
}

export function canDismiss(user: AccessAccount): boolean {
  return !['owner', 'director'].includes(user.position) && (user.status === 'active' || user.status === 'blocked');
}

export function canApprove(user: AccessAccount, actor: AccessActor): boolean {
  if (!['pending', 'blocked', 'dismissed'].includes(user.status) || user.position === 'owner') return false;
  if (user.position === 'director') return actor === 'owner';
  return true;
}

export function sessionOpen(state: AccessState, session: AccessSession): boolean {
  const user = findAccount(state, session.userId);
  if (!user || session.endedAt || session.revokedAt) return false;
  if (state.emergency?.active && user.position !== 'owner') return false;
  return (
    user.status === 'active' &&
    user.sessionVersion === session.version &&
    user.position === session.position
  );
}

function reasonOf(value: string, label: string): string {
  const text = value.trim();
  if (text.length < 5 || text.length > 2000) throw new Error(`Укажите ${label}: от 5 до 2000 символов`);
  return text;
}

function stamp(state: AccessState, actor: AccessActor) {
  const user = activeOn(state, actor);
  const title = positionTitle(actor);
  const actorName = user && user.fullName !== title ? `${title} · ${user.fullName}` : title;
  return { actorName, actorUserId: user?.id ?? '', actorPosition: actor };
}

function audit(state: AccessState, actor: AccessActor, at: string, event: string, userId: string, detail: string) {
  const mark = stamp(state, actor);
  state.audit.push({ at, event, detail, userId, ...mark });
  state.rev += 1;
}

function requireControl(state: AccessState, actor: AccessActor) {
  if (actor !== 'owner' && actor !== 'director') throw new Error('Управление доступно руководителю или владельцу');
  if (actor === 'director' && !activeOn(state, 'director')) throw new Error('Личная учётная запись управляющего отключена');
  if (actor === 'director' && state.emergency?.active && state.emergency.authority === 'owner') {
    throw new Error('Блокировку владельца может снять только владелец платформы');
  }
}

function requireWork(state: AccessState, actor: AccessActor) {
  requireControl(state, actor);
  if (state.emergency?.active) throw new Error('Доступ к СЭД временно приостановлен');
}

function revokeSessions(state: AccessState, userId: string, at: string, why: string): number {
  let count = 0;
  for (const session of state.sessions) {
    if (session.userId === userId && !session.endedAt && !session.revokedAt) {
      session.revokedAt = at;
      session.reason = why;
      count += 1;
    }
  }
  return count;
}

function account(partial: Pick<AccessAccount, 'id' | 'number' | 'fullName' | 'login' | 'position' | 'status'> & { at: string }): AccessAccount {
  return {
    email: '',
    requestedPosition: partial.position,
    sessionVersion: 1,
    registeredAt: partial.at,
    approvedAt: partial.status === 'active' ? partial.at : '',
    blockedAt: '',
    blockReason: '',
    dismissedAt: '',
    history: [{ at: partial.at, event: 'Демонстрационная учётная запись подготовлена', text: '', actorName: 'Демо', actorUserId: '' }],
    ...partial,
  };
}

export function createSeed(): AccessState {
  const at = '2026-11-20T09:00:00+03:00';
  const pendingAt = '2026-11-28T11:00:00+03:00';
  const users: AccessAccount[] = [
    account({ id: 'staff-owner', number: 'ВЛ-0001', fullName: 'Владелец платформы', login: 'owner.demo', position: 'owner', status: 'active', at }),
    account({ id: 'staff-director', number: 'СОТР-0001', fullName: 'Исполнительный директор', login: 'director.demo', position: 'director', status: 'active', at }),
    account({ id: 'staff-secretary', number: 'СОТР-0002', fullName: 'Делопроизводитель', login: 'secretary.demo', position: 'secretary', status: 'active', at }),
    account({ id: 'staff-engineer', number: 'СОТР-0003', fullName: 'Главный инженер', login: 'engineer.demo', position: 'engineer', status: 'active', at }),
    account({ id: 'staff-operator', number: 'СОТР-0004', fullName: 'Инженер по эксплуатации', login: 'operator.demo', position: 'kashuba', status: 'active', at }),
    account({ id: 'staff-accountant', number: 'СОТР-0005', fullName: 'Бухгалтер', login: 'accountant.demo', position: 'accountant', status: 'active', at }),
    {
      ...account({
        id: 'staff-pending',
        number: 'СОТР-0006',
        fullName: 'Демонстрационный сотрудник',
        login: 'demo.pending',
        position: '',
        status: 'pending',
        at: pendingAt,
      }),
      requestedPosition: 'cleaning',
      approvedAt: '',
      history: [{ at: pendingAt, event: 'Подана заявка на доступ', text: positionTitle('cleaning'), actorName: 'Демо', actorUserId: '' }],
    },
  ];
  return {
    rev: 1,
    users,
    sessions: [
      {
        id: 'session-seed',
        userId: 'staff-secretary',
        position: 'secretary',
        version: 1,
        startedAt: '2026-12-01T08:30:00+03:00',
        device: 'Браузер · демонстрационный сеанс',
        endedAt: '',
        revokedAt: '',
        reason: '',
      },
    ],
    audit: [
      {
        at,
        event: 'Подготовлены демонстрационные учётные записи',
        detail: 'Фамилии демоверсии в рабочий справочник не переносятся',
        userId: '',
        actorName: 'Демо',
        actorUserId: '',
        actorPosition: 'owner',
      },
    ],
    emergency: null,
    emergencyHistory: [],
    positionHistory: [],
    positions: [],
    workplaces: [],
  };
}

export function registerAccount(state: AccessState, input: RegisterInput, actor: AccessActor, at: string): AccessAccount {
  requireWork(state, actor);
  const surname = input.surname.trim();
  const givenName = input.givenName.trim();
  const middle = input.middle.trim();
  const fullName = [surname, givenName, middle].filter(Boolean).join(' ');
  if (!surname || !givenName || surname.length > 100 || givenName.length > 100 || middle.length > 100 || fullName.length > 200) {
    throw new Error('Укажите фамилию и имя; отчество — при наличии');
  }
  const login = input.login.trim().toLowerCase();
  if (!LOGIN.test(login)) throw new Error('Логин: 3–64 латинских буквы, цифры, точка, дефис или подчёркивание');
  if (state.users.some((user) => user.login.toLowerCase() === login)) {
    throw new Error('Этот логин уже занят, в том числе отключённой учётной записью');
  }
  if (!(input.requestedPosition in REQUEST_POSITIONS)) throw new Error('Выберите должность для рассмотрения руководителем');
  const email = input.email.trim();
  if (email.length > 200 || (email && !EMAIL.test(email))) throw new Error('Проверьте рабочую почту');
  const mark = stamp(state, actor);
  const user: AccessAccount = {
    id: `staff-${state.rev + 1}-${state.users.length + 1}`,
    number: `СОТР-${String(state.users.length + 1).padStart(4, '0')}`,
    fullName,
    login,
    email,
    requestedPosition: input.requestedPosition,
    position: '',
    status: 'pending',
    sessionVersion: 1,
    registeredAt: at,
    approvedAt: '',
    blockedAt: '',
    blockReason: '',
    dismissedAt: '',
    history: [{ at, event: 'Подана заявка на доступ', text: positionTitle(input.requestedPosition), ...mark }],
  };
  state.users.push(user);
  audit(state, actor, at, 'Подана заявка на доступ', user.id, `${user.fullName} · ${positionTitle(input.requestedPosition)}`);
  return user;
}

export function approveAccount(state: AccessState, id: string, input: ApproveInput, actor: AccessActor, at: string): AccessAccount {
  requireWork(state, actor);
  const user = findAccount(state, id);
  if (!user || !canApprove(user, actor)) throw new Error('Допуск этой учётной записи недоступен');
  const position = user.position === 'director' ? 'director' : input.position;
  if (position !== 'director' && !(position in REQUEST_POSITIONS)) throw new Error('Выберите должность и укажите основание допуска');
  const why = reasonOf(input.reason, 'основание допуска');
  const previous = user.status;
  user.position = position;
  user.status = 'active';
  user.approvedAt = at;
  user.sessionVersion += 1;
  user.blockedAt = '';
  user.blockReason = '';
  user.dismissedAt = '';
  const event = previous === 'dismissed' ? 'Работа возобновлена после увольнения' : previous === 'blocked' ? 'Доступ возобновлён' : 'Доступ подтверждён';
  const mark = stamp(state, actor);
  user.history.push({ at, event, text: `${positionTitle(position)}. ${why}`, ...mark });
  state.positionHistory ??= [];
  state.positionHistory.push({ position, from: '', to: user.fullName, reason: why, actorName: mark.actorName, at });
  audit(state, actor, at, event, user.id, `${user.fullName} · ${positionTitle(position)}`);
  return user;
}

export function rejectAccount(state: AccessState, id: string, reason: string, actor: AccessActor, at: string): AccessAccount {
  requireWork(state, actor);
  const user = findAccount(state, id);
  if (!user || user.status !== 'pending') throw new Error('Укажите причину отклонения заявки');
  const why = reasonOf(reason, 'причину отклонения');
  user.status = 'rejected';
  const mark = stamp(state, actor);
  user.history.push({ at, event: 'Заявка отклонена', text: why, ...mark });
  audit(state, actor, at, 'Отклонена заявка на доступ', user.id, why);
  return user;
}

export function disableAccount(state: AccessState, id: string, actor: AccessActor, at: string, reason = 'Доступ отключён руководителем'): AccessAccount {
  requireWork(state, actor);
  const user = findAccount(state, id);
  if (!user || !canDisable(user, actor)) throw new Error('Отключение этой учётной записи недоступно');
  const why = reasonOf(reason, 'основание отключения');
  const mark = stamp(state, actor);
  state.positionHistory ??= [];
  if (user.position) state.positionHistory.push({ position: user.position, from: user.fullName, to: '', reason: why, actorName: mark.actorName, at });
  user.status = 'blocked';
  user.sessionVersion += 1;
  user.blockedAt = at;
  user.blockReason = why;
  const sessions = revokeSessions(state, user.id, at, why);
  user.history.push({ at, event: 'Доступ отключён', text: why, ...mark });
  audit(state, actor, at, 'Отключён доступ и отозваны демосеансы', user.id, `${why}. Сеансов: ${sessions}`);
  return user;
}

export function dismissAccount(state: AccessState, id: string, actor: AccessActor, at: string): AccessAccount {
  requireWork(state, actor);
  const user = findAccount(state, id);
  if (!user || !canDismiss(user)) throw new Error('Увольнение этой учётной записи недоступно');
  const why = 'Увольнение сотрудника: доступ к СЭД закрыт';
  const seat = user.position;
  const mark = stamp(state, actor);
  state.positionHistory ??= [];
  if (seat) state.positionHistory.push({ position: seat, from: user.fullName, to: '', reason: why, actorName: mark.actorName, at });
  user.status = 'dismissed';
  user.sessionVersion += 1;
  user.dismissedAt = at;
  user.blockedAt = at;
  user.blockReason = why;
  const sessions = revokeSessions(state, user.id, at, why);
  user.history.push({ at, event: 'Уволен · доступ закрыт', text: why, ...mark });
  audit(state, actor, at, 'Закрыт доступ при увольнении', user.id, `${user.fullName} · ${positionTitle(seat)} · отозвано сеансов: ${sessions}`);
  return user;
}

export function openSession(state: AccessState, id: string, actor: AccessActor, at: string): AccessSession {
  requireWork(state, actor);
  const user = findAccount(state, id);
  if (state.emergency?.active && user?.position !== 'owner') throw new Error('Доступ к СЭД временно приостановлен');
  if (!user || user.status !== 'active' || !user.position) {
    throw new Error('Доступ не подтверждён или отключён');
  }
  const session: AccessSession = {
    id: `session-${state.rev + 1}`,
    userId: user.id,
    position: user.position,
    version: user.sessionVersion,
    startedAt: at,
    device: 'Браузер · демонстрационный сеанс',
    endedAt: '',
    revokedAt: '',
    reason: '',
  };
  state.sessions.push(session);
  audit(state, actor, at, 'Открыт демонстрационный сеанс', user.id, session.id);
  return session;
}

export function pauseAll(state: AccessState, actor: AccessActor, at: string, reason: string): Emergency {
  requireControl(state, actor);
  const why = reasonOf(reason, 'причину приостановки');
  const current = state.emergency;
  if (current?.active && !(actor === 'owner' && current.authority !== 'owner')) throw new Error('Общая блокировка уже включена');
  if (current?.active) state.emergencyHistory.push({ ...current });
  let revoked = 0;
  const whySessions = actor === 'owner' ? 'Блокировка владельцем, включая руководителя' : 'Аварийная приостановка доступа ко всей СЭД';
  for (const user of state.users) {
    if (user.status !== 'active' || user.position === 'owner') continue;
    user.sessionVersion += 1;
    revoked += revokeSessions(state, user.id, at, whySessions);
  }
  const mark = stamp(state, actor);
  const emergency: Emergency = {
    active: true,
    authority: actor,
    startedAt: at,
    startedByName: mark.actorName,
    startedByUserId: mark.actorUserId,
    reason: why,
    revoked,
    restoredAt: '',
  };
  state.emergency = emergency;
  audit(
    state,
    actor,
    at,
    actor === 'owner' ? 'Владелец приостановил доступ, включая руководителя' : 'Приостановлен доступ ко всей СЭД',
    'ALL',
    `${why}. Отозвано демосеансов: ${revoked}`,
  );
  return emergency;
}

export function resumeAll(state: AccessState, actor: AccessActor, at: string, reason: string): Emergency {
  requireControl(state, actor);
  const current = state.emergency;
  if (!current?.active) throw new Error('Общая приостановка не включена');
  if (current.authority === 'owner' && actor !== 'owner') throw new Error('Восстановление разрешено только владельцу');
  const why = reasonOf(reason, 'причину восстановления');
  state.emergencyHistory.push({ ...current, restoredAt: at });
  current.active = false;
  current.restoredAt = at;
  audit(state, actor, at, 'Восстановлена возможность личного входа', 'ALL', `${why}. Отозванные сеансы не восстанавливаются; индивидуальные блокировки сохраняются`);
  return current;
}
