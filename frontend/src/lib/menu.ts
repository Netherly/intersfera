import { User } from '@/types';
import { Workplace, workplaceOf } from '@/lib/workplace';

export type ModuleId =
  | 'legal'
  | 'technical'
  | 'accounting'
  | 'office'
  | 'cleaning'
  | 'readiness'
  | 'passports'
  | 'platform';

export type IconName =
  | 'home'
  | 'doc'
  | 'clock'
  | 'chat'
  | 'check'
  | 'cases'
  | 'money'
  | 'tools'
  | 'calendar'
  | 'people';

export interface MenuLink {
  to: string;
  label: string;
  icon: IconName;
  end?: boolean;
}

export interface MenuGroup {
  label: string;
  items: MenuLink[];
}

export type MenuEntry = MenuLink | MenuGroup;

export interface Workspace {
  id: ModuleId;
  title: string;
  icon: IconName;
}

const WORKSPACES: Workspace[] = [
  { id: 'legal', title: 'Юридическая служба', icon: 'cases' },
  { id: 'technical', title: 'Технический отдел', icon: 'tools' },
  { id: 'accounting', title: 'Бухгалтерия', icon: 'money' },
  { id: 'office', title: 'Делопроизводство', icon: 'doc' },
  { id: 'cleaning', title: 'Служба клининга', icon: 'check' },
  { id: 'readiness', title: 'Готовность домов', icon: 'check' },
  { id: 'passports', title: 'Паспорта домов', icon: 'cases' },
  { id: 'platform', title: 'Управление платформой', icon: 'check' },
];

export function isModuleId(value: string): value is ModuleId {
  return WORKSPACES.some((item) => item.id === value);
}

export function isMenuGroup(entry: MenuEntry): entry is MenuGroup {
  return 'items' in entry;
}

function stub(module: ModuleId, item: string, label: string, icon: IconName): MenuLink {
  return { to: `/section/${module}/${item}`, label, icon, end: true };
}

function legalMenu(): MenuEntry[] {
  return [
    stub('legal', 'home', 'Рабочий стол', 'home'),
    stub('legal', 'register', 'Реестр дел', 'cases'),
    stub('legal', 'calendar', 'Календарь', 'calendar'),
    stub('legal', 'requests', 'Запросы', 'chat'),
    stub('legal', 'documents', 'Документы', 'doc'),
    {
      label: 'Работа по делам',
      items: [
        stub('legal', 'claims', 'Претензии', 'doc'),
        stub('legal', 'execution', 'Исполнение решений', 'money'),
        stub('legal', 'approvals', 'Согласование', 'check'),
        stub('legal', 'events', 'Юридические события', 'calendar'),
        stub('legal', 'bulk', 'Взыскание группами', 'people'),
      ],
    },
    {
      label: 'Основания и преемственность',
      items: [
        stub('legal', 'bases', 'Договоры и дома', 'doc'),
        stub('legal', 'archive', 'Архив и опыт', 'cases'),
      ],
    },
    stub('legal', 'report', 'Отчёт руководителю', 'doc'),
  ];
}

function technicalMenu(director: boolean): MenuEntry[] {
  const items: MenuLink[] = [
    stub('technical', 'home', 'Рабочий стол', 'home'),
    stub('technical', 'ads', 'Заявки АДС', 'cases'),
    stub('technical', 'orders', 'Наряды и акты', 'doc'),
    stub('technical', 'paid', 'Платные заявки', 'money'),
    stub('technical', 'stock', 'Склад', 'cases'),
    stub('technical', 'requests', 'Запросы', 'chat'),
  ];
  if (director) {
    items.push(
      stub('technical', 'staff', 'Сотрудники и замещение', 'people'),
      stub('technical', 'imports', 'Загрузки', 'doc'),
    );
  }
  return items;
}

function accountingMenu(): MenuEntry[] {
  return [
    stub('accounting', 'home', 'Рабочий стол', 'home'),
    stub('accounting', 'calculations', 'Расчёты', 'doc'),
    stub('accounting', 'payments', 'Поступления', 'money'),
    stub('accounting', 'requests', 'Запросы', 'chat'),
  ];
}

function officeMenu(place: Workplace): MenuLink[] {
  if (place === 'executor') {
    return [
      { to: '/appeals?scope=mine', label: 'Мои обращения', icon: 'doc' },
      { to: '/requests', label: 'Запросы', icon: 'chat', end: true },
    ];
  }
  if (place !== 'director' && place !== 'clerk') return [];
  const items: MenuLink[] = [
    { to: '/stats', label: 'Рабочий стол', icon: 'home', end: true },
    { to: '/appeals', label: 'Входящие', icon: 'doc', end: true },
    { to: '/appeals?direction=outgoing', label: 'Исходящие', icon: 'doc' },
    { to: '/control', label: 'Контроль', icon: 'clock', end: true },
    { to: '/correspondents', label: 'Корреспонденты', icon: 'doc', end: true },
    { to: '/requests', label: 'Запросы', icon: 'chat', end: true },
  ];
  if (place === 'director') items.push({ to: '/overview', label: 'Обзор Фоменко', icon: 'check', end: true });
  return items;
}

function cleaningMenu(director: boolean): MenuEntry[] {
  const items: MenuLink[] = [
    stub('cleaning', 'home', 'Рабочий стол', 'home'),
    stub('cleaning', 'schedule', 'График и контроль', 'calendar'),
    stub('cleaning', 'houses', 'Дома и график', 'people'),
    stub('cleaning', 'issues', 'Замечания', 'check'),
    stub('cleaning', 'stock', 'Склад клининга', 'cases'),
    stub('cleaning', 'reports', 'Отчёты по домам', 'doc'),
    stub('cleaning', 'requests', 'Запросы', 'chat'),
    stub('cleaning', 'office', 'От делопроизводителя', 'doc'),
  ];
  if (director) items.push(stub('cleaning', 'staff', 'Работники и дома', 'people'));
  return items;
}

function readinessMenu(): MenuEntry[] {
  return [
    stub('readiness', 'home', 'Пульт подготовки', 'home'),
    stub('readiness', 'houses', 'Дома и сроки', 'people'),
    stub('readiness', 'works', 'Работы и замечания', 'tools'),
    stub('readiness', 'docs', 'Документы к сдаче', 'doc'),
    stub('readiness', 'submissions', 'Сдача и возвраты', 'doc'),
    stub('readiness', 'passports', 'Паспорта готовности', 'check'),
    stub('readiness', 'contracts', 'Договоры с РСО', 'cases'),
    stub('readiness', 'packs', 'Пакеты документов', 'doc'),
    stub('readiness', 'requests', 'Запросы', 'chat'),
    stub('readiness', 'office', 'От делопроизводителя', 'doc'),
  ];
}

function passportsMenu(): MenuEntry[] {
  return [stub('passports', 'list', 'Реестр домов', 'people')];
}

function platformMenu(): MenuEntry[] {
  return [
    { to: '/platform/stop', label: 'Аварийный пульт', icon: 'check', end: true },
    { to: '/platform/staff', label: 'Доступы сотрудников', icon: 'people' },
    { to: '/platform/audit', label: 'История управления', icon: 'doc', end: true },
    { to: '/users', label: 'Учётные записи', icon: 'people', end: true },
    { to: '/access', label: 'Должности и сотрудники', icon: 'people', end: true },
    { to: '/categories', label: 'Категории', icon: 'doc', end: true },
  ];
}

export function accessNav(user: User | null): MenuLink[] {
  if (!user || user.role === 'super_admin' || workplaceOf(user) !== 'director') return [];
  return [
    { to: '/platform/staff', label: 'Учётные записи и доступ', icon: 'people' },
    { to: '/platform/security', label: 'Защита информации', icon: 'check', end: true },
  ];
}

export function sectionMenu(module: ModuleId, place: Workplace): MenuEntry[] {
  if (module === 'legal') return legalMenu();
  if (module === 'technical') return technicalMenu(place === 'director');
  if (module === 'accounting') return accountingMenu();
  if (module === 'office') return officeMenu(place);
  if (module === 'cleaning') return cleaningMenu(place === 'director');
  if (module === 'readiness') return readinessMenu();
  if (module === 'passports') return passportsMenu();
  return platformMenu();
}

export function personalNav(place: Workplace): MenuLink[] {
  if (place === 'director') {
    return [
      { to: '/platform', label: 'Общий пульт Фоменко', icon: 'home', end: true },
      { to: '/tasks', label: 'Общая очередь', icon: 'clock', end: true },
    ];
  }
  return [{ to: '/tasks', label: 'Мои задачи', icon: 'home', end: true }];
}

export function workspacesFor(user: User | null): Workspace[] {
  const place = workplaceOf(user);
  let ids: ModuleId[] = [];
  if (place === 'director') {
    ids = ['legal', 'technical', 'accounting', 'office', 'cleaning', 'readiness', 'passports'];
    if (user?.role === 'super_admin') ids.push('platform');
  } else if (place === 'clerk') {
    ids = ['office', 'passports'];
  } else if (place === 'executor') {
    ids = ['office'];
  } else if (user) {
    if (user.departments.includes('legal')) ids.push('legal');
    if (user.departments.includes('technical')) ids.push('technical');
    if (user.departments.includes('accounting')) ids.push('accounting');
    if (user.departments.includes('appeals')) ids.push('office');
  }
  return WORKSPACES.filter((item) => ids.includes(item.id));
}

export function homeTo(module: ModuleId, place: Workplace): string {
  if (module === 'office') {
    return place === 'executor' ? '/appeals?scope=mine' : '/stats';
  }
  if (module === 'passports') return '/section/passports/list';
  if (module === 'platform') return '/platform/stop';
  return `/section/${module}/home`;
}

export function moduleFromPath(pathname: string): ModuleId | null {
  const section = pathname.match(/^\/section\/([^/]+)/);
  if (section && isModuleId(section[1])) return section[1];
  if (pathname.startsWith('/department/')) {
    const id = pathname.split('/')[2] ?? '';
    if (id === 'legal' || id === 'technical' || id === 'accounting') return id;
    if (id === 'appeals') return 'office';
  }
  if (pathname === '/platform' || pathname.startsWith('/platform/') || pathname === '/users' || pathname === '/access' || pathname === '/categories') return 'platform';
  if (
    pathname === '/stats' ||
    pathname.startsWith('/appeals') ||
    pathname.startsWith('/outgoing') ||
    pathname.startsWith('/mail') ||
    pathname.startsWith('/materials') ||
    pathname.startsWith('/history') ||
    pathname.startsWith('/correspondents') ||
    pathname.startsWith('/control') ||
    pathname.startsWith('/requests') ||
    pathname.startsWith('/overview')
  ) {
    return 'office';
  }
  return null;
}

export function itemActive(item: MenuLink, pathname: string, search: string): boolean {
  const params = new URLSearchParams(search);
  if (item.to === '/appeals') {
    return pathname === '/appeals' && params.get('direction') !== 'outgoing' && !params.get('scope');
  }
  if (item.to === '/appeals?scope=mine') {
    return pathname.startsWith('/appeals') && params.get('direction') !== 'outgoing';
  }
  if (item.to === '/appeals?direction=outgoing') {
    return pathname === '/appeals' && params.get('direction') === 'outgoing';
  }
  const path = item.to.split('?')[0];
  if (item.end) return pathname === path;
  return pathname === path || pathname.startsWith(`${path}/`);
}

export function sectionTitle(module: ModuleId, item: string, place: Workplace): string | null {
  const links = sectionMenu(module, place).flatMap((entry) => (isMenuGroup(entry) ? entry.items : [entry]));
  return links.find((link) => link.to === `/section/${module}/${item}`)?.label ?? null;
}

export function positionTitle(user: User | null): string {
  const place = workplaceOf(user);
  if (place === 'director') return 'Исполнительный директор';
  if (place === 'clerk') return 'Делопроизводитель';
  if (place === 'executor') return 'Исполнитель';
  return user?.role_name || 'Сотрудник';
}

export function workspaceHeading(place: Workplace): { title: string; caption: string } {
  if (place === 'director') {
    return {
      title: 'Рабочие пространства',
      caption: 'Обзор подразделений и контроль исполнения',
    };
  }
  return {
    title: 'Ваше рабочее пространство',
    caption: 'Доступ в пределах назначенной должности',
  };
}
