import { ReactNode, useEffect, useId, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { useAccess } from '@/access/store';
import {
  IconName,
  MenuEntry,
  MenuLink,
  ModuleId,
  Workspace,
  accessNav,
  homeTo,
  isMenuGroup,
  itemActive,
  moduleFromPath,
  personalNav,
  positionTitle,
  sectionMenu,
  workspaceHeading,
  workspacesFor,
} from '@/lib/menu';
import { AccessSuspended } from '@/pages/access/Suspended';
import { workplaceOf } from '@/lib/workplace';

const ICON_PATHS: Record<IconName, string> = {
  home: 'M3 10 12 3l9 7M5 9v12h5v-7h4v7h5V9',
  doc: 'M14 2H5v20h14V7zM14 2v6h5M8 12h8M8 16h8',
  clock: 'M12 8v4l3 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  chat: 'M21 11.5a8.3 8.3 0 0 1-.9 3.8 8.4 8.4 0 0 1-7.5 4.7 8.3 8.3 0 0 1-3.8-.9L3 21l1.9-5.8a8.3 8.3 0 0 1-.9-3.8A8.4 8.4 0 0 1 8.7 3.9a8.3 8.3 0 0 1 3.8-.9h.5a8.4 8.4 0 0 1 8 8z',
  check: 'm5 12 4 4L19 6',
  cases: 'M4 7h16v14H4zM8 7V3h8v4M4 12h16M10 11v3h4v-3',
  money: 'M3 5h18v14H3zM3 9h18M15 14h3',
  tools: 'm14.7 6.3 3 3M3 21l6-6M14 3a5 5 0 0 0-5 7L3 16a3.5 3.5 0 0 0 5 5l6-6a5 5 0 0 0 7-5l-4 3-4-4 3-4a5 5 0 0 0-2-2',
  calendar: 'M8 3v3M16 3v3M4 7h16M5 5h14a1 1 0 0 1 1 1v13H4V6a1 1 0 0 1 1-1',
  people: 'M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M9.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M20 8v6M17 11h6',
};

function NavIcon({ name }: { name: IconName }) {
  return (
    <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}

function BrandMark() {
  return (
    <span className="brand-mark brand-mark--word" aria-hidden="true">
      ЖИС
    </span>
  );
}

function NavGroup({
  label,
  items,
  pathname,
  search,
  children,
}: {
  label: string;
  items: MenuLink[];
  pathname: string;
  search: string;
  children: ReactNode;
}) {
  const routeOpen = items.some((item) => itemActive(item, pathname, search));
  const [open, setOpen] = useState(routeOpen);

  useEffect(() => {
    if (routeOpen) setOpen(true);
  }, [routeOpen]);

  return (
    <details
      className="nav-group"
      open={open}
      onToggle={(event) => {
        const next = event.currentTarget.open;
        if (routeOpen && !next) {
          event.currentTarget.open = true;
          setOpen(true);
          return;
        }
        setOpen(next);
      }}
    >
      <summary>{label}</summary>
      {children}
    </details>
  );
}

function Chevron() {
  return (
    <svg className="workspace-switch__chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function WorkspaceSwitch({
  label,
  items,
  current,
  onPick,
}: {
  label: string;
  items: Workspace[];
  current: ModuleId;
  onPick: (id: ModuleId) => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const active = items.find((item) => item.id === current) ?? items[0];

  useEffect(() => {
    if (!open) return;
    root.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
    function onPointer(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!active) return null;

  return (
    <div className="workspace-switch" ref={root}>
      <div className="nav-section">{label}</div>
      <div className="workspace-switch__control">
        <button
          type="button"
          className={open ? 'workspace-switch__button workspace-switch__button--open' : 'workspace-switch__button'}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={menuId}
          title={active.title}
          onClick={() => setOpen((value) => !value)}
        >
          <NavIcon name={active.icon} />
          <span>{active.title}</span>
          <Chevron />
        </button>
        {open && (
          <ul className="workspace-switch__menu" id={menuId} role="listbox" aria-label={label}>
            {items.map((item) => {
              const selected = item.id === active.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={selected}
                    className={selected ? 'workspace-switch__option workspace-switch__option--active' : 'workspace-switch__option'}
                    onClick={() => {
                      setOpen(false);
                      onPick(item.id);
                    }}
                  >
                    <NavIcon name={item.icon} />
                    <span>{item.title}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

function moscowDate(): string {
  return new Intl.DateTimeFormat('ru-RU', {
    timeZone: 'Europe/Moscow',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date());
}

function LogoutIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}

export function Layout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [picked, setPicked] = useState<ModuleId>('office');
  const { state: accessState, actor } = useAccess();
  const place = workplaceOf(user);
  const ownerStop = accessState.emergency?.active && accessState.emergency.authority === 'owner';
  const paused = Boolean(accessState.emergency?.active) && actor !== 'owner';
  const recovery = paused && actor === 'director' && !ownerStop && location.pathname.startsWith('/platform/security');
  const visible = workspacesFor(user);
  const located = moduleFromPath(location.pathname);
  const current =
    located && visible.some((item) => item.id === located)
      ? located
      : visible.some((item) => item.id === picked)
        ? picked
        : visible[0]?.id ?? 'office';
  const workspace = visible.find((item) => item.id === current);
  const onTasks = location.pathname === '/tasks';
  const onPlatform = location.pathname === '/platform';
  const moduleTitle = onPlatform
    ? 'Общий пульт Фоменко'
    : onTasks
      ? place === 'director'
        ? 'Общая очередь'
        : 'Мои задачи'
      : workspace?.title ?? 'СЭД ЖИС';
  const spaces = workspaceHeading(place);
  const entries: MenuEntry[] = [...personalNav(place), ...accessNav(user), ...sectionMenu(current, place)];
  const initial = (user?.full_name ?? '?').trim().charAt(0).toUpperCase() || '?';

  function openModule(id: ModuleId) {
    setPicked(id);
    setMenuOpen(false);
    navigate(homeTo(id, place));
  }

  const closeMenu = () => setMenuOpen(false);

  function renderLink(item: MenuLink) {
    const active = itemActive(item, location.pathname, location.search);
    return (
      <Link
        key={item.to}
        to={item.to}
        onClick={closeMenu}
        aria-current={active ? 'page' : undefined}
        className={active ? 'nav-link nav-link--active' : 'nav-link'}
      >
        <NavIcon name={item.icon} />
        <span>{item.label}</span>
      </Link>
    );
  }

  return (
    <div className="layout">
      <div className="mobile-topbar">
        <button
          className="burger"
          onClick={() => setMenuOpen((v) => !v)}
          aria-label="Меню"
          aria-expanded={menuOpen}
        >
          <span />
          <span />
          <span />
        </button>
        <div className="mobile-topbar__brand">
          <BrandMark />
          СЭД ЖИС
        </div>
      </div>

      <aside className={menuOpen ? 'sidebar sidebar--open' : 'sidebar'}>
        <div className="sidebar__brand">
          <BrandMark />
          <div>
            <div className="sidebar__brand-name">СЭД ЖИС</div>
            <div className="sidebar__brand-sub">Цифровая платформа</div>
          </div>
        </div>

        <div className="nav-section">{moduleTitle}</div>
        <nav className="sidebar__nav" aria-label="Разделы рабочего пространства">
          {entries.map((entry) => {
            if (!isMenuGroup(entry)) return renderLink(entry);
            return (
              <NavGroup
                key={entry.label}
                label={entry.label}
                items={entry.items}
                pathname={location.pathname}
                search={location.search}
              >
                {entry.items.map(renderLink)}
              </NavGroup>
            );
          })}
        </nav>

        {visible.length > 0 && (
          <WorkspaceSwitch label={spaces.title} items={visible} current={current} onPick={openModule} />
        )}

        <div className="sidebar__user">
          <span className="sidebar__avatar" aria-hidden="true">
            {initial}
          </span>
          <span className="sidebar__user-text">
            <span className="sidebar__username" title={user?.full_name}>
              {user?.full_name}
            </span>
            <span className="sidebar__userrole">{positionTitle(user)}</span>
          </span>
          <button className="sidebar__logout" onClick={logout} title="Выйти" aria-label="Выйти">
            <LogoutIcon />
          </button>
        </div>
      </aside>

      {menuOpen && <div className="sidebar-backdrop" onClick={closeMenu} />}

      <div className="content">
        <header className="topbar">
          <div className="topbar__crumb">
            СЭД ЖИС <span>/</span> <b>{moduleTitle}</b>
          </div>
          <div className="topbar__note">Дата контроля: {moscowDate()} МСК</div>
        </header>
        <main className="main">{paused && !recovery ? <AccessSuspended /> : <Outlet />}</main>
      </div>
    </div>
  );
}
