import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ACTOR_LABEL, moscowToday } from '@/office/model';
import { QUEUE_GROUPS, QueueGroup, actionQueue } from '@/office/queue';
import { useOffice } from '@/office/store';
import { requestsFor } from './Requests';
import { DESK_ICONS, DeskIcon, DocumentTable, PageIntro, RegisterDialog, RegisterPreset, RequestPill, SearchField } from './parts';
import { SiteInbox } from './SiteInbox';

export function OfficeDesk() {
  const { state, actor, staff, staffId } = useOffice();
  const navigate = useNavigate();
  const today = moscowToday();
  const [group, setGroup] = useState<(typeof QUEUE_GROUPS)[number]['id']>('all');
  const [showAll, setShowAll] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [registerOpen, setRegisterOpen] = useState(false);
  const [siteOpen, setSiteOpen] = useState(false);
  const [preset, setPreset] = useState<RegisterPreset | null>(null);
  const [requestWay, setRequestWay] = useState<'incoming' | 'outgoing'>('incoming');
  const [requestQuery, setRequestQuery] = useState('');
  const [requestFilter, setRequestFilter] = useState('all');
  const queue = useMemo(() => actionQueue(state, today, staff), [staff, state, today]);
  const filteredQueue = queue.filter((item) => group === 'all' || item.group === group);
  const visibleQueue = showAll ? filteredQueue : filteredQueue.slice(0, 8);
  const openIncoming = state.docs.filter((doc) => doc.direction === 'incoming' && !['sent', 'closed'].includes(doc.flow));
  const withoutOwner = openIncoming.filter((doc) => doc.requiresAnswer && (!doc.assignee || !doc.due)).length;
  const late = openIncoming.filter((doc) => doc.due && doc.due < today).length;
  const atClerk = state.docs.filter((doc) => doc.direction === 'incoming' && doc.flow === 'review').length;
  const waitingSend = state.docs.filter((doc) => doc.direction === 'outgoing' && doc.flow === 'approved').length;
  const needle = query.trim().toLowerCase();
  const journal = state.docs.filter((doc) => {
    const blob = `${doc.number} ${doc.party} ${doc.subject} ${doc.documentKind} ${doc.assignee}`.toLowerCase();
    if (needle && !blob.includes(needle)) return false;
    if (filter === 'active') return !['sent', 'closed'].includes(doc.flow);
    if (filter === 'late') return Boolean(doc.due && doc.due < today && !['sent', 'closed'].includes(doc.flow));
    if (filter === 'review') return doc.flow === 'review' || (doc.direction === 'outgoing' && ['draft', 'preparing'].includes(doc.flow));
    if (filter === 'send') return doc.flow === 'approved';
    if (filter === 'failed') return doc.flow === 'deliveryFailed';
    if (filter === 'unassigned') return doc.direction === 'incoming' && doc.requiresAnswer && !['sent', 'closed'].includes(doc.flow) && (!doc.assignee || !doc.due);
    return true;
  });
  const tomorrow = new Date(`${today}T12:00:00Z`);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  const tomorrowIso = tomorrow.toISOString().slice(0, 10);
  const attention = state.docs
    .filter((doc) => doc.due && doc.due <= tomorrowIso && !['sent', 'closed'].includes(doc.flow))
    .sort((a, b) => a.due.localeCompare(b.due));
  const requestRows = requestsFor(state, actor, requestWay, staffId).filter((item) => {
    const blob = `${item.title} ${item.description} ${item.context}`.toLowerCase();
    if (requestQuery.trim() && !blob.includes(requestQuery.trim().toLowerCase())) return false;
    if (requestFilter === 'open') return item.status !== 'Ответ принят';
    if (requestFilter === 'late') return item.due < today && item.status !== 'Ответ принят';
    if (requestFilter === 'reply') return item.status === 'Ответ предоставлен';
    if (requestFilter === 'rework') return item.status === 'На доработке';
    return true;
  });
  const incomingRequests = requestsFor(state, actor, 'incoming', staffId).length;
  const outgoingRequests = requestsFor(state, actor, 'outgoing', staffId).length;
  const dayLabel = new Intl.DateTimeFormat('ru-RU', {
    timeZone: 'Europe/Moscow',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  return (
    <div>
      <PageIntro
        eyebrow={dayLabel}
        title="Рабочий стол делопроизводителя"
        note="Каждый документ — с номером, ответственным, сроком и подтверждением направления"
      >
        {actor === 'clerk' && (
          <button className="btn btn--primary" type="button" onClick={() => setRegisterOpen(true)}>
            <DeskIcon d={DESK_ICONS.plus} />
            Зарегистрировать документ
          </button>
        )}
      </PageIntro>

      {attention.length > 0 && (
        <section className="card desk-panel desk-alerts">
          <div className="desk-panel__head">
            <div>
              <h2>Требует моего внимания · {attention.length}</h2>
              <p>Просрочено, сегодня и завтра</p>
            </div>
            <button className="desk-more" type="button" onClick={() => navigate('/control')}>
              Все уведомления
            </button>
          </div>
          <div className="desk-alert-grid">
            {attention.slice(0, 3).map((doc) => (
              <button
                key={doc.id}
                className={doc.due < today ? 'desk-alert desk-alert--late' : 'desk-alert'}
                type="button"
                onClick={() => navigate(`/appeals/${doc.id}`)}
              >
                <b>{doc.subject}</b>
                <small>
                  {doc.number} · {doc.due.split('-').reverse().join('.')}
                </small>
              </button>
            ))}
          </div>
        </section>
      )}

      {(actor === 'clerk' || actor === 'director') && (
        <div className="desk-tools">
          <button className="btn" type="button" onClick={() => setSiteOpen(true)}>
            Обращения с сайта
            {(state.siteDrafts ?? []).some((item) => item.status === 'draft') ? ` · ${(state.siteDrafts ?? []).filter((item) => item.status === 'draft').length}` : ''}
          </button>
        </div>
      )}

      <div className="stats-grid desk-stats">
        <button className="stat-card" type="button" onClick={() => setFilter('unassigned')}>
          <div className="stat-card__label">
            Без исполнителя или срока
            <DeskIcon d={DESK_ICONS.doc} />
          </div>
          <div className="stat-card__value">{withoutOwner}</div>
          <small>Открыть обращения</small>
        </button>
        <button className="stat-card stat-card--alert" type="button" onClick={() => navigate('/control')}>
          <div className="stat-card__label">
            Просрочены без отправки
            <DeskIcon d={DESK_ICONS.clock} />
          </div>
          <div className="stat-card__value">{late}</div>
          <small>Контроль направления ответа</small>
        </button>
        <button className="stat-card" type="button" onClick={() => setFilter('review')}>
          <div className="stat-card__label">
            У делопроизводителя
            <DeskIcon d={DESK_ICONS.check} />
          </div>
          <div className="stat-card__value">{atClerk}</div>
          <small>Редактирование, бланк и подпись</small>
        </button>
        <button className="stat-card" type="button" onClick={() => navigate('/appeals?direction=outgoing')}>
          <div className="stat-card__label">
            Ожидают отправки
            <DeskIcon d={DESK_ICONS.doc} />
          </div>
          <div className="stat-card__value">{waitingSend}</div>
          <small>Подписанные ответы без подтверждения отправки</small>
        </button>
      </div>

      <section className="card desk-panel">
        <div className="desk-panel__head">
          <div>
            <h2>Что сделать сейчас</h2>
            <p>Следующее действие по документу · сначала недоставка, отсутствующие сроки и просрочки</p>
          </div>
          <select
            aria-label="Действия в очереди"
            value={group}
            onChange={(event) => {
              setGroup(event.target.value as 'all' | QueueGroup);
              setShowAll(false);
            }}
          >
            {QUEUE_GROUPS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label} ({item.id === 'all' ? queue.length : queue.filter((row) => row.group === item.id).length})
              </option>
            ))}
          </select>
        </div>
        <div className="desk-actions">
          {visibleQueue.map((item) => (
            <button key={`${item.group}-${item.id}`} className="desk-action" type="button" onClick={() => navigate(`/appeals/${item.id}`)}>
              <span className={item.priority < 3 ? 'desk-due desk-due--urgent' : 'desk-due'}>
                {item.group === 'delivery' ? 'Ждём доставку' : item.group === 'failed' ? 'Не доставлено' : item.due ? item.due.split('-').reverse().join('.') : 'Нужен срок'}
              </span>
              <span>
                <b>{item.action}</b>
                <small>
                  {item.number} · {item.subject}
                </small>
                <small>
                  {item.party}
                  {item.assignee ? ` · ${item.assignee}` : ''}
                </small>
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
          <SearchField label="Поиск документов" placeholder="Номер, тема, заявитель или исполнитель" value={query} onChange={setQuery} />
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
        <DocumentTable docs={journal} today={today} state={state} />
        <div className="desk-foot">Показано {journal.length} из {state.docs.length}</div>
      </section>

      <section className="card desk-panel">
        <div className="desk-panel__head">
          <div>
            <h2>Запросы в вашем пульте</h2>
            <p>Отображаются запросы, в которых участвует ваша должность</p>
          </div>
          <Link className="btn btn--primary" to="/requests">
            Новый запрос
          </Link>
        </div>
        <div className="desk-tabs" role="tablist" aria-label="Направление запросов">
          <button type="button" className="desk-tab" role="tab" aria-selected={requestWay === 'incoming'} onClick={() => setRequestWay('incoming')}>
            Входящие <span>{incomingRequests}</span>
          </button>
          <button type="button" className="desk-tab" role="tab" aria-selected={requestWay === 'outgoing'} onClick={() => setRequestWay('outgoing')}>
            Исходящие <span>{outgoingRequests}</span>
          </button>
        </div>
        <div className="desk-toolbar">
          <SearchField label="Поиск по запросам" placeholder="Тема, номер или участник" value={requestQuery} onChange={setRequestQuery} />
          <select aria-label="Статус запросов" value={requestFilter} onChange={(event) => setRequestFilter(event.target.value)}>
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
              {requestRows.map((item) => (
                <tr key={item.id} className="row-link" onClick={() => navigate('/requests')}>
                  <td>
                    <b>{item.title}</b>
                    <div className="text-muted">{item.context || item.description}</div>
                  </td>
                  <td>{ACTOR_LABEL[requestWay === 'incoming' ? item.sender : item.recipient]}</td>
                  <td className={item.due < today && item.status !== 'Ответ принят' ? 'status-error' : undefined}>{item.due.split('-').reverse().join('.')}</td>
                  <td>
                    <RequestPill status={item.status} />
                  </td>
                </tr>
              ))}
              {requestRows.length === 0 && (
                <tr>
                  <td colSpan={4}>
                    <div className="desk-empty">
                      <b>{requestWay === 'incoming' ? 'Нет входящих запросов' : 'Нет исходящих запросов'}</b>
                      <div>Новые запросы появятся здесь.</div>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="desk-fence">Карточка запроса и переданные материалы доступны участникам. Полное дело и чужой модуль не открываются.</div>
      </section>
      <SiteInbox
        open={siteOpen}
        onClose={() => setSiteOpen(false)}
        onRegister={(next) => {
          setPreset(next);
          setSiteOpen(false);
          setRegisterOpen(true);
        }}
      />
      <RegisterDialog
        open={registerOpen}
        preset={preset}
        onClose={() => {
          setRegisterOpen(false);
          setPreset(null);
        }}
      />
    </div>
  );
}
