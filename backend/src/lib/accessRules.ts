// Должности и проверки доступа. Фамилии демоверсии сюда не входят.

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
export type AccessActor = 'owner' | 'director';
export type AccountStatus = 'pending' | 'active' | 'blocked' | 'rejected' | 'dismissed';

const LOGIN = /^[a-z0-9][a-z0-9._-]{2,63}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function positionTitle(id: string): string {
  if (id === 'director') return 'Исполнительный директор';
  if (id === 'owner') return 'Владелец платформы';
  if (id in REQUEST_POSITIONS) return REQUEST_POSITIONS[id as RequestPosition];
  return 'Должность не выбрана';
}

export function isRequestPosition(id: string): id is RequestPosition {
  return id in REQUEST_POSITIONS;
}

export function reasonOf(value: string, label: string): string {
  const text = value.trim();
  if (text.length < 5 || text.length > 2000) {
    throw new Error(`Укажите ${label}: от 5 до 2000 символов`);
  }
  return text;
}

export function checkLogin(value: string): string {
  const login = value.trim().toLowerCase();
  if (!LOGIN.test(login)) {
    throw new Error('Логин: 3–64 латинских буквы, цифры, точка, дефис или подчёркивание');
  }
  return login;
}

export function checkEmail(value: string): string {
  const email = value.trim();
  if (email.length > 200 || (email && !EMAIL.test(email))) throw new Error('Проверьте рабочую почту');
  return email;
}

export function checkName(surname: string, givenName: string, middle: string): string {
  const family = surname.trim();
  const given = givenName.trim();
  const patronymic = middle.trim();
  const fullName = [family, given, patronymic].filter(Boolean).join(' ');
  if (!family || !given || family.length > 100 || given.length > 100 || patronymic.length > 100 || fullName.length > 200) {
    throw new Error('Укажите фамилию и имя; отчество — при наличии');
  }
  return fullName;
}

export const WORKPLACES = [
  { id: 'appeals', label: 'Делопроизводство', roleName: 'Сотрудник', departments: ['appeals'] },
  { id: 'legal', label: 'Юридическая служба', roleName: 'Юрист', departments: ['legal'] },
  { id: 'accounting', label: 'Бухгалтерия', roleName: 'Бухгалтер', departments: ['accounting'] },
  { id: 'technical', label: 'Технический отдел', roleName: 'Техник', departments: ['technical'] },
  { id: 'techclerk', label: 'Делопроизводство технического отдела', roleName: 'Сотрудник', departments: ['technical', 'appeals'] },
  { id: 'director', label: 'Руководитель', roleName: 'Директор', departments: ['appeals', 'legal', 'accounting', 'technical'] },
] as const;

export type WorkplaceId = (typeof WORKPLACES)[number]['id'];

const LETTERS: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y',
  к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f',
  х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
};

export function workplaceById(id: string) {
  return WORKPLACES.find((item) => item.id === id) ?? null;
}

export function checkTitle(value: string): string {
  const title = value.trim().replace(/\s+/g, ' ');
  if (title.length < 2 || title.length > 120) throw new Error('Название должности: от 2 до 120 символов');
  return title;
}

export function codeFromTitle(value: string): string {
  const folded = value
    .trim()
    .toLowerCase()
    .split('')
    .map((char) => LETTERS[char] ?? char)
    .join('');
  const code = folded.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  return code || 'position';
}

export function seatFor(position: string): { roleName: string; departments: string[] } {
  if (position === 'director') {
    return { roleName: 'Директор', departments: ['appeals', 'legal', 'accounting', 'technical'] };
  }
  if (position === 'arb' || position === 'debt') return { roleName: 'Юрист', departments: ['legal'] };
  if (position === 'accountant') return { roleName: 'Бухгалтер', departments: ['accounting'] };
  if (position === 'engineer' || position === 'kashuba') return { roleName: 'Техник', departments: ['technical'] };
  if (position === 'techclerk') return { roleName: 'Сотрудник', departments: ['technical', 'appeals'] };
  if (isRequestPosition(position)) return { roleName: 'Сотрудник', departments: ['appeals'] };
  throw new Error('Выберите должность и укажите основание допуска');
}

export function canDisable(user: { status: string; position: string }, actor: AccessActor): boolean {
  if (user.status !== 'active' || user.position === 'owner') return false;
  if (user.position === 'director') return actor === 'owner';
  return true;
}

export function canDismiss(user: { status: string; position: string }): boolean {
  return !['owner', 'director'].includes(user.position) && (user.status === 'active' || user.status === 'blocked');
}

export function canApprove(user: { status: string; position: string }, actor: AccessActor): boolean {
  if (!['pending', 'blocked', 'dismissed'].includes(user.status) || user.position === 'owner') return false;
  if (user.position === 'director') return actor === 'owner';
  return true;
}

export interface LoginSubject {
  role: string;
  position: string;
  is_active: boolean;
  access_status: string;
  roleName: string | null;
}

export interface EmergencyGate {
  emergency_active: boolean;
  emergency_authority: string;
}

export function loginBlockReason(user: LoginSubject, control: EmergencyGate | null): string | null {
  if (user.access_status === 'pending') return 'Заявка ещё не подтверждена';
  if (user.access_status === 'rejected') return 'Заявка отклонена';
  if (user.access_status === 'dismissed') return 'Доступ закрыт при увольнении';
  if (user.access_status === 'blocked' || !user.is_active) return 'Доступ отключён';
  if (control?.emergency_active && user.role !== 'super_admin') {
    const director = user.position === 'director' || user.roleName === 'Директор';
    if (control.emergency_authority === 'director' && director) return null;
    return 'Доступ к СЭД временно приостановлен';
  }
  return null;
}

export function sessionMatches(tokenVersion: number | undefined, current: number): boolean {
  return (tokenVersion ?? 1) === current;
}
