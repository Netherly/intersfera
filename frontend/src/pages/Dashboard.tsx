import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { formatDate, getApiError } from '@/lib/format';
import { StatusBadge } from '@/components/StatusBadge';
import { AppealListItem, Paginated } from '@/types';

function DeskIcon({ d }: { d: string }) {
  return (
    <svg className="desk-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

const ICONS = {
  doc: 'M14 2H5v20h14V7zM14 2v6h5M8 12h8M8 16h8',
  clock: 'M12 8v4l3 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  check: 'm5 12 4 4L19 6',
  plus: 'M12 5v14M5 12h14',
};

type QueueGroup = 'distribute' | 'projects' | 'format' | 'sign' | 'send' | 'failed' | 'delivery' | 'control';

const GROUPS: { id: 'all' | QueueGroup; label: string }[] = [
  { id: 'all', label: 'Все действия' },
  { id: 'distribute', label: 'Распределить' },
  { id: 'projects', label: 'Принять проекты' },
  { id: 'format', label: 'Оформить ответ' },
  { id: 'sign', label: 'Получить сканы' },
  { id: 'send', label: 'Отправить' },
  { id: 'failed', label: 'Не доставлено' },
  { id: 'delivery', label: 'Проверить доставку' },
  { id: 'control', label: 'Проверить исполнение' },
];

interface QueueItem {
  id: number;
  number: string;
  subject: string;
  party: string;
  assignee: string;
  group: QueueGroup;
  action: string;
  due: string;
  priority: number;
}

function todayMoscow(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Moscow' }).format(new Date());
}

function plusDays(iso: string, days: number): string {
  const date = new Date(`${iso}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function dueLabel(due: string, today: string, group: QueueGroup): string {
  if (group === 'delivery') return 'Ждём доставку';
  if (group === 'failed') return 'Не доставлено';
  if (!due) return 'Нужен срок';
  if (due < today) return `Просрочено · ${formatDate(due)}`;
  if (due === today) return 'Срок сегодня';
  return formatDate(due);
}

function priorityOf(group: QueueGroup, due: string, today: string): number {
  if (group === 'failed') return 0;
  if (!due && group !== 'delivery') return 1;
  if (due && due < today) return 2;
  if (due === today) return 3;
  if (group === 'delivery') return 5;
  return 4;
}

function classify(row: AppealListItem, today: string): QueueItem | null {
  if (row.status === 'Завершено') return null;
  const due = row.reply_deadline ?? '';
  const party = row.sender || 'Адресат не указан';
  const assignee = row.assignee?.full_name ?? '';
  const soon = plusDays(today, 2);
  let group: QueueGroup | '' = '';
  let action = '';

  if (row.direction !== 'outgoing') {
    if (!row.assignee_id || !row.reply_deadline) {
      group = 'distribute';
      action = !row.assignee_id ? 'Назначить исполнителя и срок' : 'Указать срок ответа';
    } else if (row.status === 'На согласовании' || row.status === 'Ответ подготовлен') {
      group = 'projects';
      action = 'Принять проект в оформление';
    } else if (due && due <= soon && (row.status === 'Новое' || row.status === 'В работе')) {
      group = 'control';
      action = 'Проверить готовность проекта исполнителя';
    }
  } else if (row.status === 'Новое' || row.status === 'В работе') {
    group = 'format';
    action = 'Оформить ответ или приложить подписанный скан';
  } else if (row.status === 'Ответ подготовлен') {
    group = 'sign';
    action = 'Получить и приложить подписанный скан';
  } else if (row.status === 'На согласовании') {
    group = 'send';
    action = 'Зафиксировать отправку подписанного ответа';
  }

  if (!group) return null;
  return {
    id: row.id,
    number: row.incoming_number,
    subject: row.summary?.trim() || row.category || (row.direction === 'outgoing' ? 'Исходящий документ' : 'Входящий документ'),
    party,
    assignee,
    group,
    action,
    due,
    priority: priorityOf(group, due, today),
  };
}

function deadlineText(row: AppealListItem, today: string): string {
  if (row.status === 'Завершено') return 'Завершено';
  if (!row.reply_deadline) return row.direction === 'outgoing' ? 'Срок не указан' : 'Требуется назначить срок';
  if (row.reply_deadline < today) return `Просрочено · ${formatDate(row.reply_deadline)}`;
  return `Ответ до ${formatDate(row.reply_deadline)}`;
}

export function Dashboard() {
  const { hasPermission } = useAuth();
  const navigate = useNavigate();
  const canCreate = hasPermission('appeals.create');
  const showAppeals = hasPermission('appeals.view');
  const [rows, setRows] = useState<AppealListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [requestWay, setRequestWay] = useState<'incoming' | 'outgoing'>('incoming');
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [group, setGroup] = useState<(typeof GROUPS)[number]['id']>('all');
  const [showAll, setShowAll] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const today = todayMoscow();

  useEffect(() => {
    if (!showAppeals) return;
    api
      .get<Paginated<AppealListItem>>('/appeals', { params: { page: 1, pageSize: 100 } })
      .then((res) => {
        setRows(res.data.items);
        setTotal(res.data.total);
      })
      .catch((err) => setError(getApiError(err, 'Не удалось открыть рабочий стол')))
      .finally(() => setLoaded(true));
  }, [showAppeals]);

  const queue = useMemo(
    () =>
      rows
        .map((row) => classify(row, today))
        .filter((item): item is QueueItem => item !== null)
        .sort((a, b) => a.priority - b.priority || (a.due || '9999').localeCompare(b.due || '9999') || a.number.localeCompare(b.number)),
    [rows, today],
  );

  const openIncoming = rows.filter((row) => row.direction !== 'outgoing' && row.status !== 'Завершено');
  const withoutOwner = openIncoming.filter((row) => !row.assignee_id || !row.reply_deadline).length;
  const late = openIncoming.filter((row) => row.reply_deadline && row.reply_deadline < today).length;
  const atClerk = rows.filter((row) => row.status === 'На согласовании' || row.status === 'Ответ подготовлен').length;
  const waitingSend = rows.filter(
    (row) => row.direction === 'outgoing' && (row.status === 'Ответ подготовлен' || row.status === 'На согласовании'),
  ).length;

  const tomorrow = plusDays(today, 1);
  const attention = rows
    .filter((row) => row.status !== 'Завершено' && row.reply_deadline && row.reply_deadline <= tomorrow)
    .sort((a, b) => (a.reply_deadline || '').localeCompare(b.reply_deadline || ''));
  const dayLabel = new Intl.DateTimeFormat('ru-RU', {
    timeZone: 'Europe/Moscow',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const filteredQueue = queue.filter((item) => group === 'all' || item.group === group);
  const visibleQueue = showAll ? filteredQueue : filteredQueue.slice(0, 8);

  const needle = query.trim().toLowerCase();
  const journal = rows.filter((row) => {
    const blob = `${row.incoming_number} ${row.sender} ${row.summary} ${row.category} ${row.sender_type} ${row.assignee?.full_name ?? ''}`.toLowerCase();
    if (needle && !blob.includes(needle)) return false;
    if (filter === 'active') return row.status !== 'Завершено';
    if (filter === 'late') return Boolean(row.reply_deadline && row.reply_deadline < today && row.status !== 'Завершено');
    if (filter === 'review') return row.status === 'На согласовании' || row.status === 'Ответ подготовлен';
    if (filter === 'send') return row.direction === 'outgoing' && row.status !== 'Завершено';
    if (filter === 'failed') return false;
    if (filter === 'unassigned') return row.direction !== 'outgoing' && row.status !== 'Завершено' && (!row.assignee_id || !row.reply_deadline);
    return true;
  });

  return (
    <div>
      <div className="page-header desk-head">
        <div>
          <div className="page-eyebrow">{dayLabel}</div>
          <h1 className="page-title">Рабочий стол делопроизводителя</h1>
          <p>Каждый документ — с номером, ответственным, сроком и подтверждением направления</p>
        </div>
        {canCreate && (
          <button className="btn btn--primary" type="button" onClick={() => navigate('/appeals', { state: { create: true } })}>
            <DeskIcon d={ICONS.plus} />
            Зарегистрировать документ
          </button>
        )}
      </div>

      {!showAppeals && (
        <div className="card">
          <p>Сводка обращений доступна сотрудникам делопроизводства.</p>
        </div>
      )}
      {showAppeals && error && <p className="status-error">{error}</p>}
      {showAppeals && !error && !loaded && <p className="text-muted">Загрузка…</p>}
      {showAppeals && loaded && !error && (
        <>
          {attention.length > 0 && (
            <section className="card desk-panel desk-alerts">
              <div className="desk-panel__head">
                <div>
                  <h2>Требует моего внимания · {attention.length}</h2>
                  <p>Просрочено, сегодня и завтра</p>
                </div>
                <Link className="desk-more" to="/control">Все уведомления</Link>
              </div>
              <div className="desk-alert-grid">
                {attention.slice(0, 3).map((row) => (
                  <button key={row.id} className={row.reply_deadline && row.reply_deadline < today ? 'desk-alert desk-alert--late' : 'desk-alert'} type="button" onClick={() => navigate(`/appeals/${row.id}`)}>
                    <b>{row.summary?.trim() || row.sender || row.incoming_number}</b>
                    <small>{row.incoming_number} · {row.reply_deadline ? formatDate(row.reply_deadline) : ''}</small>
                  </button>
                ))}
              </div>
            </section>
          )}
          {canCreate && (
            <div className="desk-tools">
              <Link className="btn" to="/mail">Обращения с сайта</Link>
            </div>
          )}
          <div className="stats-grid desk-stats">
            <Link className="stat-card" to="/appeals?unassigned=1">
              <div className="stat-card__label">Без исполнителя или срока<DeskIcon d={ICONS.doc} /></div>
              <div className="stat-card__value">{withoutOwner}</div>
              <small>Открыть обращения</small>
            </Link>
            <Link className="stat-card stat-card--alert" to="/control">
              <div className="stat-card__label">Просрочены без отправки<DeskIcon d={ICONS.clock} /></div>
              <div className="stat-card__value">{late}</div>
              <small>Контроль направления ответа</small>
            </Link>
            <Link className="stat-card" to="/control">
              <div className="stat-card__label">У делопроизводителя<DeskIcon d={ICONS.check} /></div>
              <div className="stat-card__value">{atClerk}</div>
              <small>Редактирование, бланк и подпись</small>
            </Link>
            <Link className="stat-card" to="/appeals?direction=outgoing">
              <div className="stat-card__label">Ожидают отправки<DeskIcon d={ICONS.doc} /></div>
              <div className="stat-card__value">{waitingSend}</div>
              <small>Подписанные ответы без подтверждения отправки</small>
            </Link>
          </div>

          <section className="card desk-panel">
            <div className="desk-panel__head">
              <div>
                <h2>Что сделать сейчас</h2>
                <p>Следующее действие по документу · сначала недоставка, отсутствующие сроки и просрочки</p>
              </div>
              <select aria-label="Действия в очереди" value={group} onChange={(event) => { setGroup(event.target.value as typeof group); setShowAll(false); }}>
                {GROUPS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label} ({item.id === 'all' ? queue.length : queue.filter((row) => row.group === item.id).length})
                  </option>
                ))}
              </select>
            </div>
            <div className="desk-actions">
              {visibleQueue.map((item) => (
                <button key={item.id} className="desk-action" type="button" onClick={() => navigate(`/appeals/${item.id}`)}>
                  <span className={item.priority < 3 ? 'desk-due desk-due--urgent' : 'desk-due'}>{dueLabel(item.due, today, item.group)}</span>
                  <span>
                    <b>{item.action}</b>
                    <small>{item.number} · {item.subject}</small>
                    <small>{item.party}{item.assignee ? ` · ${item.assignee}` : ''}</small>
                  </span>
                  <span aria-hidden="true">→</span>
                </button>
              ))}
              {visibleQueue.length === 0 && <div className="desk-empty">По этому этапу действий нет.</div>}
            </div>
            <div className="desk-foot">
              Показано {visibleQueue.length} из {filteredQueue.length}
              {filteredQueue.length > 8 && (
                <button className="desk-more" type="button" onClick={() => setShowAll((value) => !value)}>
                  {showAll ? 'Свернуть' : 'Показать всю очередь'}
                </button>
              )}
            </div>
          </section>

          <section className="card desk-panel">
            <div className="desk-panel__head">
              <div>
                <h2>Документы и ответы</h2>
                <p>Документы, сроки и результаты — в едином журнале</p>
              </div>
            </div>
            <div className="desk-toolbar">
              <input
                className="input"
                type="search"
                aria-label="Поиск документов"
                placeholder="Номер, тема, заявитель или исполнитель"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              <select aria-label="Состояние документов" value={filter} onChange={(event) => setFilter(event.target.value)}>
                <option value="all">Все документы</option>
                <option value="active">На контроле</option>
                <option value="late">Просроченные</option>
                <option value="review">У делопроизводителя: оформление и подпись</option>
                <option value="send">Ожидают отправки</option>
                <option value="failed">Не доставлены</option>
                <option value="unassigned">Без исполнителя или срока</option>
              </select>
            </div>
            <div className="table-scroll">
              <table className="table">
                <thead>
                  <tr>
                    <th>Документ / обращение</th>
                    <th>Участник / исполнитель</th>
                    <th>Срок и контроль</th>
                    <th>Состояние</th>
                  </tr>
                </thead>
                <tbody>
                  {journal.map((row) => (
                    <tr key={row.id} className="row-link" onClick={() => navigate(`/appeals/${row.id}`)}>
                      <td>
                        <b>{row.incoming_number}</b>
                        <div>{row.summary?.trim() || row.category || 'Обращение'}</div>
                        <small className="text-muted">
                          {row.category ? `Вид: ${row.category} · ` : ''}
                          {formatDate(row.appeal_date)}
                        </small>
                      </td>
                      <td>
                        {row.sender || '—'}
                        <small className="text-muted" style={{ display: 'block' }}>
                          {row.assignee?.full_name || (row.direction === 'outgoing' ? '' : 'Исполнитель не назначен')}
                        </small>
                      </td>
                      <td className={row.reply_deadline && row.reply_deadline < today && row.status !== 'Завершено' ? 'status-error' : undefined}>
                        {deadlineText(row, today)}
                      </td>
                      <td>
                        <StatusBadge status={row.status} />
                      </td>
                    </tr>
                  ))}
                  {journal.length === 0 && (
                    <tr>
                      <td colSpan={4} className="text-muted">
                        По выбранным условиям документов нет.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="desk-foot">
              Показано {journal.length} из {rows.length}
              {total > rows.length ? ` · в журнале ${total}, на столе последние ${rows.length}` : ''}
            </div>
          </section>

          <section className="card desk-panel">
            <div className="desk-panel__head">
              <div>
                <h2>Запросы в вашем пульте</h2>
                <p>Отображаются запросы, в которых участвует ваша должность</p>
              </div>
              <Link className="btn btn--primary" to="/requests">Новый запрос</Link>
            </div>
            <div className="desk-tabs" role="tablist" aria-label="Направление запросов">
              <button type="button" className="desk-tab" role="tab" aria-selected={requestWay === 'incoming'} onClick={() => setRequestWay('incoming')}>
                Входящие <span>0</span>
              </button>
              <button type="button" className="desk-tab" role="tab" aria-selected={requestWay === 'outgoing'} onClick={() => setRequestWay('outgoing')}>
                Исходящие <span>0</span>
              </button>
            </div>
            <div className="desk-toolbar">
              <input className="input" type="search" aria-label="Поиск по запросам" placeholder="Тема, номер или участник" readOnly />
              <select aria-label="Статус запросов" defaultValue="all">
                <option value="all">Все статусы</option>
                <option value="open">Открытые</option>
                <option value="late">Просроченные</option>
                <option value="reply">Ответы для приёмки</option>
                <option value="rework">На доработке</option>
              </select>
            </div>
            <div className="table-scroll">
              <table className="table">
                <thead>
                  <tr>
                    <th>Запрос / основание</th>
                    <th>{requestWay === 'incoming' ? 'От кого' : 'Кому'}</th>
                    <th>Срок</th>
                    <th>Статус</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colSpan={4}>
                      <div className="desk-empty">
                        <b>{requestWay === 'incoming' ? 'Нет входящих запросов' : 'Нет исходящих запросов'}</b>
                        <div>Новые запросы появятся здесь.</div>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="desk-fence">Карточка запроса и переданные материалы доступны участникам. Полное дело и чужой модуль не открываются.</div>
          </section>
        </>
      )}
    </div>
  );
}
