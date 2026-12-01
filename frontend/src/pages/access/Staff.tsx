import { useState } from 'react';
import { approveAccess, disableAccess, dismissAccess } from '@/access/api';
import { canDismiss, positionTitle } from '@/access/model';
import { useAccess } from '@/access/store';
import { Modal } from '@/components/Modal';
import { AccountCard, ApproveDialog, RegisterDialog, RejectDialog } from '@/pages/access/Account';
import { AccessNote, StatusPill } from '@/pages/access/parts';

const FILTERS = [
  ['all', 'Все'],
  ['pending', 'Новые заявки'],
  ['active', 'Доступ открыт'],
  ['blocked', 'Отключены'],
  ['dismissed', 'Уволенные'],
  ['rejected', 'Отклонены'],
] as const;

export function AccessStaff({ variant = 'access' }: { variant?: 'access' | 'accounts' }) {
  const { state, actor, ready, command } = useAccess();
  const accounts = variant === 'accounts';
  const owner = actor === 'owner' && !accounts;
  const director = actor === 'director' || accounts;
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>('all');
  const [cardId, setCardId] = useState('');
  const [registerOpen, setRegisterOpen] = useState(false);
  const [approveId, setApproveId] = useState('');
  const [rejectId, setRejectId] = useState('');
  const rows = state.users
    .filter((user) => user.position !== 'owner')
    .filter((user) => owner || filter === 'all' || user.status === filter);

  if (!ready) return <p className="text-muted">Загрузка учётных записей…</p>;

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Личные учётные записи</div>
          <h1 className="page-title">{owner ? 'Доступы сотрудников' : 'Учётные записи и доступ'}</h1>
          <p className="text-muted">
            {owner
              ? 'Отдельно можно отключить сотрудника, в том числе руководителя.'
              : 'Личные доступы сотрудников и закрытие доступа при увольнении.'}
          </p>
        </div>
        {director && (
          <button className="btn btn--primary" type="button" onClick={() => setRegisterOpen(true)}>
            Регистрация
          </button>
        )}
      </div>
      <AccessNote>
        {owner
          ? 'Защищённый доступ владельца сотрудникам не передаётся. Отключение завершает текущий вход. Пароль при восстановлении не сбрасывается.'
          : 'Руководитель закрывает доступ выбранному сотруднику одной кнопкой. Текущий вход завершается. На одной должности может оставаться несколько сотрудников.'}
      </AccessNote>
      <section className="card desk-panel">
        <div className="desk-panel__head">
          <div>
            <h2>{owner ? 'Личные учётные записи' : 'Сотрудники и заявки'}</h2>
            <p>
              {owner
                ? 'Защищённый доступ владельца не передаётся сотрудникам'
                : 'Увольнение закрывает личный доступ. Временная блокировка доступна в карточке'}
            </p>
          </div>
        </div>
        {director && (
          <div className="desk-tabs" role="tablist" aria-label="Состояние доступа">
            {FILTERS.map(([id, label]) => (
              <button key={id} className="desk-tab" type="button" role="tab" aria-selected={filter === id} onClick={() => setFilter(id)}>
                {label}
              </button>
            ))}
          </div>
        )}
        <table className="table">
          <thead>
            <tr>
              <th>Сотрудник / логин</th>
              <th>Должность</th>
              <th>{owner ? 'Состояние' : 'Доступ'}</th>
              <th>Действие</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((user) => (
              <tr key={user.id}>
                <td>
                  <b>{user.fullName}</b>
                  <div className="text-muted">
                    {user.login} · {user.number}
                  </div>
                </td>
                <td>{positionTitle(user.position || user.requestedPosition, state.positions)}</td>
                <td>
                  <StatusPill state={state} user={user} />
                </td>
                <td>
                  <div className="access-actions">
                    <button className="btn btn--sm" type="button" onClick={() => setCardId(user.id)}>
                      Карточка
                    </button>
                    {owner && user.status === 'active' && (
                      <button
                        className="btn btn--sm"
                        type="button"
                        onClick={() => void command(() => disableAccess(user.id, 'Доступ отключён владельцем платформы'), 'Доступ сотрудника изменён')}
                      >
                        Отключить доступ
                      </button>
                    )}
                    {owner && user.status === 'blocked' && (
                      <button
                        className="btn btn--sm"
                        type="button"
                        onClick={() =>
                          void command(
                            () => approveAccess(user.id, { position: user.position, reason: 'Доступ восстановлен владельцем платформы', replace: false }),
                            'Доступ сотрудника изменён',
                          )
                        }
                      >
                        Восстановить доступ
                      </button>
                    )}
                    {director && canDismiss(user) && (
                      <button
                        className="btn btn--sm"
                        type="button"
                        onClick={() => void command(() => dismissAccess(user.id), `${user.fullName}: доступ закрыт при увольнении. Документы сохранены`)}
                      >
                        Уволен — закрыть доступ
                      </button>
                    )}
                    {director && user.status === 'pending' && (
                      <button className="btn btn--primary btn--sm" type="button" onClick={() => setApproveId(user.id)}>
                        Рассмотреть
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={4} className="text-muted">
                  В этом списке никого нет.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {director && <p className="desk-fence">Запрет входа проверяет сервер: отключённый сотрудник не получит данные и не продолжит прежний сеанс.</p>}
      </section>
      <Modal open={Boolean(cardId)} title="Личная учётная запись" onClose={() => setCardId('')} width={640}>
        {cardId && (
          <AccountCard
            id={cardId}
            onApprove={(id) => {
              setCardId('');
              setApproveId(id);
            }}
            onReject={(id) => {
              setCardId('');
              setRejectId(id);
            }}
          />
        )}
      </Modal>
      <RegisterDialog open={registerOpen} onClose={() => setRegisterOpen(false)} />
      {approveId && actor !== 'staff' && <ApproveDialog id={approveId} onClose={() => setApproveId('')} />}
      {rejectId && actor !== 'staff' && <RejectDialog id={rejectId} actor={actor} onClose={() => setRejectId('')} />}
    </div>
  );
}
