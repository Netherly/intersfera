import { FormEvent, useMemo, useState } from 'react';
import { REPLY_CHANNELS } from '@/office/model';
import { useOffice } from '@/office/store';
import { PageIntro, SearchField } from './parts';

export function OfficeCorrespondents() {
  const { state, actor, command } = useOffice();
  const [query, setQuery] = useState('');
  const [name, setName] = useState('');
  const [group, setGroup] = useState('Другие организации');
  const [email, setEmail] = useState('');
  const [postal, setPostal] = useState('');
  const [handover, setHandover] = useState('');
  const [channel, setChannel] = useState('Почта России');
  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return state.correspondents.filter((item) => !needle || `${item.name} ${item.group} ${item.email}`.toLowerCase().includes(needle));
  }, [query, state.correspondents]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const ok = await command('addCorrespondent', { input: { name, group, email, postal, handover, preferredChannel: channel } }, 'Корреспондент добавлен');
    if (ok) {
      setName('');
      setEmail('');
      setPostal('');
      setHandover('');
    }
  }

  return (
    <div>
      <PageIntro eyebrow="Делопроизводство" title="Корреспонденты" note="Общие наименования. Адрес и способ ответа на конкретной карточке могут отличаться." />
      <section className="card desk-panel">
        <div className="desk-toolbar">
          <SearchField label="Поиск корреспондентов" placeholder="Наименование или группа" value={query} onChange={setQuery} />
        </div>
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>Наименование</th>
                <th>Группа</th>
                <th>Почта</th>
                <th>Почтовый адрес</th>
                <th>Нарочно</th>
                <th>Обычный способ</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((item) => (
                <tr key={item.id}>
                  <td>{item.name}</td>
                  <td>{item.group}</td>
                  <td>{item.email || '—'}</td>
                  <td>{item.postal || '—'}</td>
                  <td>{item.handover || '—'}</td>
                  <td>{item.preferredChannel}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {actor === 'clerk' && (
        <section className="office-box">
          <h2>Новый корреспондент</h2>
          <form className="office-form" onSubmit={onSubmit}>
            <label className="field">
              <span className="field__label">Наименование</span>
              <input className="input" value={name} onChange={(event) => setName(event.target.value)} required />
            </label>
            <label className="field">
              <span className="field__label">Группа</span>
              <input className="input" value={group} onChange={(event) => setGroup(event.target.value)} />
            </label>
            <label className="field">
              <span className="field__label">Почта</span>
              <input className="input" value={email} onChange={(event) => setEmail(event.target.value)} />
            </label>
            <label className="field">
              <span className="field__label">Почтовый адрес</span>
              <input className="input" value={postal} onChange={(event) => setPostal(event.target.value)} />
            </label>
            <label className="field">
              <span className="field__label">Куда вручить нарочно</span>
              <input className="input" value={handover} onChange={(event) => setHandover(event.target.value)} />
            </label>
            <label className="field">
              <span className="field__label">Обычный способ ответа</span>
              <select className="input" value={channel} onChange={(event) => setChannel(event.target.value)}>
                {REPLY_CHANNELS.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
            <button className="btn btn--primary" type="submit">
              Добавить
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
