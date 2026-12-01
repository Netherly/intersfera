import { FormEvent, useState } from 'react';
import { Modal } from '@/components/Modal';
import { createPosition, hidePosition, updatePosition } from '@/access/api';
import { AccessPosition, accessTime, peopleOn, positionTitle } from '@/access/model';
import { useAccess } from '@/access/store';
import { AccountCard, RegisterDialog } from '@/pages/access/Account';
import { AccessNote } from '@/pages/access/parts';

export function Positions() {
  const { state, ready, command } = useAccess();
  const [cardId, setCardId] = useState('');
  const [registerPosition, setRegisterPosition] = useState('');
  const [editing, setEditing] = useState<AccessPosition | null | undefined>(undefined);
  const history = (state.positionHistory ?? []).slice().reverse();
  const rows = state.positions.filter((item) => item.active || peopleOn(state, item.code).length > 0);

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Должности</div>
          <h1 className="page-title">Должности и сотрудники</h1>
          <p className="text-muted">На одной должности может работать несколько сотрудников.</p>
        </div>
        <button className="btn btn--primary" type="button" onClick={() => setEditing(null)}>
          Новая должность
        </button>
      </div>
      <AccessNote>
        Должность открывает раздел: делопроизводство, юридическую службу, бухгалтерию или технический отдел. Название можно изменить, людей на должности это не снимает.
      </AccessNote>
      <section className="card desk-panel">
        <div className="desk-panel__head">
          <div>
            <h2>Назначения по должностям</h2>
            <p>Пустая должность вакантна. Новый сотрудник добавляется рядом с теми, кто уже работает.</p>
          </div>
        </div>
        <table className="table">
          <thead>
            <tr>
              <th>Должность</th>
              <th>Сотрудники</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {!ready && (
              <tr>
                <td colSpan={3} className="text-muted">
                  Загрузка должностей…
                </td>
              </tr>
            )}
            {ready && rows.length === 0 && (
              <tr>
                <td colSpan={3} className="text-muted">
                  Должностей пока нет.
                </td>
              </tr>
            )}
            {ready &&
              rows.map((item) => {
                const people = peopleOn(state, item.code);
                return (
                  <tr key={item.code}>
                    <td>
                      <b>{item.title}</b>
                      <div className="text-muted">{state.workplaces.find((place) => place.id === item.workplace)?.label}</div>
                    </td>
                    <td>
                      {people.length === 0 && 'Вакантно'}
                      <div className="access-actions">
                        {people.map((person) => (
                          <button key={person.id} className="btn btn--sm" type="button" onClick={() => setCardId(person.id)}>
                            {person.fullName}
                          </button>
                        ))}
                      </div>
                    </td>
                    <td>
                      <div className="access-actions">
                        <button className="btn btn--sm" type="button" onClick={() => setRegisterPosition(item.code)}>
                          Добавить
                        </button>
                        <button className="btn btn--sm" type="button" onClick={() => setEditing(item)}>
                          Настроить
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </section>
      <details className="office-box">
        <summary>История кадровых назначений</summary>
        {history.length === 0 && <p className="text-muted">Назначений пока не меняли.</p>}
        {history.map((change, index) => (
          <p key={`${change.at}-${index}`}>
            <b>
              {positionTitle(change.position, state.positions)} · {accessTime(change.at)}
            </b>
            <br />
            {(change.from || 'Вакантно') + ' → ' + (change.to || 'Вакантно')}
            {change.reason ? `. ${change.reason}` : ''}
            <span className="text-muted"> · {change.actorName}</span>
          </p>
        ))}
      </details>
      <Modal open={Boolean(cardId)} title="Личная учётная запись" onClose={() => setCardId('')} width={640}>
        {cardId && <AccountCard id={cardId} />}
      </Modal>
      <RegisterDialog open={Boolean(registerPosition)} initialPosition={registerPosition} lockPosition onClose={() => setRegisterPosition('')} />
      {editing !== undefined && (
        <PositionDialog
          position={editing}
          busyPeople={editing ? peopleOn(state, editing.code).length : 0}
          onClose={() => setEditing(undefined)}
          onSave={(title, workplace) =>
            command(
              () => (editing ? updatePosition(editing.code, { title, workplace }) : createPosition({ title, workplace })),
              editing ? 'Должность сохранена' : 'Должность добавлена',
            )
          }
          onHide={
            editing && !editing.system
              ? () => command(() => hidePosition(editing.code), 'Должность скрыта')
              : undefined
          }
        />
      )}
    </div>
  );
}

function PositionDialog({
  position,
  busyPeople,
  onClose,
  onSave,
  onHide,
}: {
  position: AccessPosition | null;
  busyPeople: number;
  onClose: () => void;
  onSave: (title: string, workplace: string) => Promise<boolean>;
  onHide?: () => Promise<boolean>;
}) {
  const { state } = useAccess();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const ok = await onSave(String(form.get('title') ?? ''), String(form.get('workplace') ?? ''));
    if (ok) onClose();
  }

  return (
    <Modal open title={position ? 'Настройка должности' : 'Новая должность'} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="field">
          <label className="field__label">Название</label>
          <input className="input" name="title" required minLength={2} maxLength={120} defaultValue={position?.title ?? ''} autoComplete="off" />
        </div>
        <div className="field">
          <label className="field__label">Раздел</label>
          {position?.code === 'director' && <input type="hidden" name="workplace" value="director" />}
          <select name="workplace" defaultValue={position?.workplace || 'appeals'} disabled={position?.code === 'director'}>
            {state.workplaces.map((place) => (
              <option key={place.id} value={place.id}>
                {place.label}
              </option>
            ))}
          </select>
        </div>
        <p className="text-muted">Раздел определяет, какой стол откроется у сотрудников этой должности. На ней может быть несколько человек.</p>
        <div className="access-actions">
          <button className="btn btn--primary" type="submit">
            Сохранить
          </button>
          {onHide && (
            <button
              className="btn"
              type="button"
              disabled={busyPeople > 0}
              onClick={() => {
                void onHide().then((ok) => {
                  if (ok) onClose();
                });
              }}
            >
              Скрыть
            </button>
          )}
        </div>
        {onHide && busyPeople > 0 && <p className="text-muted">Скрыть должность можно, когда на ней не останется действующих сотрудников.</p>}
      </form>
    </Modal>
  );
}
