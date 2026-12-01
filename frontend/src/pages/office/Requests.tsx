import { FormEvent, useEffect, useState } from 'react';
import { ACTOR_LABEL, OfficeState, moscowToday } from '@/office/model';
import { useOffice } from '@/office/store';
import { PageIntro, RequestPill, SearchField } from './parts';

export function requestsFor(state: OfficeState, actor: string, way: 'incoming' | 'outgoing', staffId = '') {
  return state.requests.filter((item) => {
    if (item.recipientStaffId || item.senderStaffId) {
      const incoming = item.recipientStaffId === staffId;
      const outgoing = item.senderStaffId === staffId || (!item.senderStaffId && item.sender === actor);
      if (actor === 'director') return way === 'outgoing' ? item.sender === 'director' || item.senderStaffId === staffId : item.sender !== 'director' && item.senderStaffId !== staffId;
      return way === 'incoming' ? incoming : outgoing;
    }
    if (actor !== 'director' && item.sender !== actor && item.recipient !== actor) return false;
    return way === 'incoming' ? item.recipient === actor || (actor === 'director' && item.sender !== 'director') : item.sender === actor;
  });
}

export function OfficeRequests() {
  const { state, actor, staff, staffId, command } = useOffice();
  const people = [...staff.filter((item) => item.id !== staffId), ...(actor === 'director' ? [] : [{ id: 'director', title: 'Директор' }])];
  const [way, setWay] = useState<'incoming' | 'outgoing'>('incoming');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [recipient, setRecipient] = useState('');
  const firstPerson = people[0]?.id ?? '';
  useEffect(() => {
    if (!recipient && firstPerson) setRecipient(firstPerson);
  }, [firstPerson, recipient]);
  const [due, setDue] = useState(moscowToday());
  const [context, setContext] = useState('');
  const [reply, setReply] = useState('');
  const [query, setQuery] = useState('');
  const rows = requestsFor(state, actor, way, staffId).filter((item) => {
    const needle = query.trim().toLowerCase();
    return !needle || `${item.title} ${item.description} ${item.context}`.toLowerCase().includes(needle);
  });

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    const ok = await command('createRequest', { input: { title, description, recipient, due, context } }, 'Запрос сохранён в исходящих');
    if (ok) {
      setTitle('');
      setDescription('');
      setContext('');
      setWay('outgoing');
    }
  }

  return (
    <div>
      <PageIntro eyebrow="Делопроизводство" title="Запросы" note="Поручение конкретному сотруднику. Карточка другого модуля отсюда не открывается." />
      <section className="card desk-panel">
      <div className="desk-tabs" role="tablist" aria-label="Направление запросов">
        <button type="button" className="desk-tab" role="tab" aria-selected={way === 'incoming'} onClick={() => setWay('incoming')}>
          Входящие
        </button>
        <button type="button" className="desk-tab" role="tab" aria-selected={way === 'outgoing'} onClick={() => setWay('outgoing')}>
          Исходящие
        </button>
      </div>
      <div className="desk-toolbar">
        <SearchField label="Поиск по запросам" placeholder="Тема, номер или участник" value={query} onChange={setQuery} />
      </div>
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>Запрос / основание</th>
                <th>{way === 'incoming' ? 'От кого' : 'Кому'}</th>
                <th>Срок</th>
                <th>Статус</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((item) => (
                <tr key={item.id}>
                  <td>
                    <b>{item.title}</b>
                    <div>{item.description}</div>
                    {item.context && <small className="text-muted">{item.context}</small>}
                    {item.reply && <div>Ответ: {item.reply}</div>}
                    {way === 'incoming' && item.recipient === actor && item.status !== 'Ответ принят' && (
                      <form
                        className="office-form"
                        onSubmit={(event) => {
                          event.preventDefault();
                          void command('replyRequest', { id: item.id, reply }, 'Ответ отправлен');
                        }}
                      >
                        <input className="input" aria-label="Ответ на запрос" value={reply} onChange={(event) => setReply(event.target.value)} placeholder="Текст ответа" />
                        <button className="btn btn--primary" type="submit">
                          Ответить
                        </button>
                      </form>
                    )}
                    {way === 'outgoing' && item.sender === actor && item.status === 'Ответ предоставлен' && (
                      <div className="office-form__actions">
                        <button className="btn btn--primary" type="button" onClick={() => void command('acceptRequest', { id: item.id }, 'Ответ принят')}>
                          Принять ответ
                        </button>
                        <button className="btn" type="button" onClick={() => void command('returnRequest', { id: item.id }, 'Запрос возвращён на доработку')}>
                          Вернуть на доработку
                        </button>
                      </div>
                    )}
                  </td>
                  <td>
                    {way === 'incoming'
                      ? staff.find((person) => person.id === item.senderStaffId)?.title || ACTOR_LABEL[item.sender]
                      : staff.find((person) => person.id === item.recipientStaffId)?.title || ACTOR_LABEL[item.recipient]}
                  </td>
                  <td>{item.due.split('-').reverse().join('.')}</td>
                  <td>
                    <RequestPill status={item.status} />
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={4}>
                    <div className="desk-empty">
                      <b>{way === 'incoming' ? 'Нет входящих запросов' : 'Нет исходящих запросов'}</b>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      <section className="office-box">
        <h2>Новый запрос</h2>
        <form className="office-form" onSubmit={onCreate}>
          <label className="field">
            <span className="field__label">Тема</span>
            <input className="input" value={title} onChange={(event) => setTitle(event.target.value)} required />
          </label>
          <label className="field">
            <span className="field__label">Что требуется</span>
            <textarea className="input" value={description} onChange={(event) => setDescription(event.target.value)} required />
          </label>
          <label className="field">
            <span className="field__label">Получатель</span>
            <select className="input" value={recipient} onChange={(event) => setRecipient(event.target.value)}>
              {people.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="field__label">Ответить до</span>
            <input className="input" type="date" value={due} onChange={(event) => setDue(event.target.value)} required />
          </label>
          <label className="field">
            <span className="field__label">Основание</span>
            <input className="input" value={context} onChange={(event) => setContext(event.target.value)} placeholder="Номер документа" />
          </label>
          <button className="btn btn--primary" type="submit">
            Создать запрос
          </button>
        </form>
      </section>
    </div>
  );
}
