import { FormEvent, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Modal } from '@/components/Modal';
import { approveAccess, disableAccess, dismissAccess, registerAccess, rejectAccess } from '@/access/api';
import {
  AccessActor,
  AccessState,
  accessTime,
  canApprove,
  canDisable,
  canDismiss,
  findAccount,
  positionTitle,
} from '@/access/model';
import { useAccess } from '@/access/store';
import { AccessNote, StatusPill } from '@/pages/access/parts';

function positionChoices(state: AccessState, actor: string, current = '') {
  return state.positions.filter((item) => {
    if (current && item.code === current) return true;
    if (!item.active) return false;
    if (item.workplace === 'director' && actor !== 'owner') return false;
    return true;
  });
}

export function AccessAccount() {
  const { id = '' } = useParams();
  return (
    <div>
      <Link className="office-back" to="/platform/staff">
        Назад к списку
      </Link>
      <AccountCard id={id} />
    </div>
  );
}

export function AccountCard({ id, onApprove, onReject }: { id: string; onApprove?: (id: string) => void; onReject?: (id: string) => void }) {
  const { state, actor, command } = useAccess();
  const user = findAccount(state, id);
  if (!user || user.position === 'owner' || actor === 'staff') return <p>Учётная запись недоступна.</p>;

  return (
    <div>
      <p className="text-muted">{user.number}</p>
      <h2 style={{ marginTop: 0 }}>{user.fullName}</h2>
      <p>
        Логин: {user.login}
        <br />
        {user.email || 'Рабочая почта не указана'}
      </p>
      <p>
        <StatusPill state={state} user={user} />
      </p>
      <p>
        <b>Должность: </b>
        {positionTitle(user.position || user.requestedPosition, state.positions)}
      </p>
      {user.status === 'dismissed' && (
        <AccessNote>
          Доступ закрыт при увольнении. Новый вход запрещён, прежние сеансы отозваны. Документы и история сохранены. Общая кнопка восстановления не возвращает уволенного сотрудника.
        </AccessNote>
      )}
      <div className="access-actions">
        {canDisable(user, actor) && (
          <button
            className="btn btn--sm"
            type="button"
            onClick={() => {
              const why = actor === 'owner' ? 'Доступ отключён владельцем платформы' : 'Доступ отключён руководителем';
              void command(() => disableAccess(user.id, why), 'Доступ отключён. Текущий вход сотрудника завершён');
            }}
          >
            {actor === 'owner' ? 'Отключить доступ' : 'Временно отключить доступ'}
          </button>
        )}
        {canDismiss(user) && actor === 'director' && (
          <button
            className="btn btn--sm"
            type="button"
            onClick={() => {
              void command(() => dismissAccess(user.id), `${user.fullName}: доступ закрыт при увольнении. Документы сохранены`);
            }}
          >
            Уволен — закрыть доступ
          </button>
        )}
        {canApprove(user, actor) && onApprove && (
          <button className="btn btn--primary btn--sm" type="button" onClick={() => onApprove(user.id)}>
            {user.status === 'dismissed' ? 'Возобновить работу' : user.status === 'blocked' ? 'Возобновить доступ' : 'Подтвердить должность'}
          </button>
        )}
        {user.status === 'pending' && onReject && (
          <button className="btn btn--sm" type="button" onClick={() => onReject(user.id)}>
            Отклонить заявку
          </button>
        )}
      </div>
      <p className="text-muted">Номер сеанса: {user.sessionVersion}. Отключение и аварийная остановка завершают текущий вход, сотруднику нужно войти заново.</p>
      <details className="office-box">
        <summary>История учётной записи</summary>
        {user.history.map((event, index) => (
          <p key={`${event.at}-${index}`}>
            <b>
              {accessTime(event.at)} · {event.actorName}
            </b>
            <br />
            {event.event}
            {event.text ? ` — ${event.text}` : ''}
          </p>
        ))}
      </details>
    </div>
  );
}

export function RegisterDialog({
  open,
  onClose,
  initialPosition = '',
  lockPosition = false,
}: {
  open: boolean;
  onClose: () => void;
  initialPosition?: string;
  lockPosition?: boolean;
}) {
  const { state, actor, command } = useAccess();
  const choices = positionChoices(state, actor, initialPosition);
  const [position, setPosition] = useState(initialPosition || choices[0]?.code || '');

  useEffect(() => {
    if (!open) return;
    const list = positionChoices(state, actor, initialPosition);
    setPosition(initialPosition || list[0]?.code || '');
  }, [open, initialPosition, actor, state.positions]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (actor !== 'owner' && actor !== 'director') return;
    const form = new FormData(event.currentTarget);
    const ok = await command(
      () =>
        registerAccess({
          surname: String(form.get('surname') ?? ''),
          givenName: String(form.get('givenName') ?? ''),
          middle: String(form.get('middle') ?? ''),
          login: String(form.get('login') ?? ''),
          email: String(form.get('email') ?? ''),
          requestedPosition: position,
        }),
      'Заявка сохранена. Доступ ожидает подтверждения руководителя',
    );
    if (ok) onClose();
  }

  return (
    <Modal open={open} title="Регистрация сотрудника" onClose={onClose}>
      <p className="text-muted">Заявка сохраняется в базе. Доступ откроется после подтверждения должности, тогда же задаётся пароль для входа.</p>
      <form onSubmit={submit}>
        <div className="field">
          <label className="field__label">Фамилия</label>
          <input className="input" name="surname" required maxLength={100} autoComplete="off" />
        </div>
        <div className="field">
          <label className="field__label">Имя</label>
          <input className="input" name="givenName" required maxLength={100} autoComplete="off" />
        </div>
        <div className="field">
          <label className="field__label">Отчество — при наличии</label>
          <input className="input" name="middle" maxLength={100} autoComplete="off" />
        </div>
        <div className="field">
          <label className="field__label">Личный логин</label>
          <input className="input" name="login" required minLength={3} maxLength={64} placeholder="ivanov.ai" autoComplete="off" />
        </div>
        <div className="field">
          <label className="field__label">Рабочая почта — необязательно</label>
          <input className="input" name="email" type="email" maxLength={200} autoComplete="off" />
        </div>
        <div className="field">
          <label className="field__label">Должность для подтверждения</label>
          <select value={position} disabled={lockPosition} onChange={(event) => setPosition(event.target.value)}>
            {choices.map((item) => (
              <option key={item.code} value={item.code}>
                {item.title}
              </option>
            ))}
          </select>
        </div>
        <button className="btn btn--primary" type="submit">
          Подать заявку на доступ
        </button>
      </form>
    </Modal>
  );
}

export function ApproveDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { state, actor, command } = useAccess();
  const user = findAccount(state, id);
  const chosen = user?.position === 'director' ? 'director' : user?.requestedPosition || user?.position || '';
  const choices = positionChoices(state, actor, chosen);
  const [position, setPosition] = useState(chosen || choices[0]?.code || '');
  const [reason, setReason] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => {
    const list = positionChoices(state, actor, user?.position === 'director' ? 'director' : user?.requestedPosition || user?.position || '');
    const next = user?.position === 'director' ? 'director' : user?.requestedPosition || user?.position || list[0]?.code || '';
    setPosition(next);
    setReason('');
    setPassword('');
  }, [id, user?.position, user?.requestedPosition, actor, state.positions]);

  if (!user) return null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    const ok = await command(
      () => approveAccess(id, { position, reason, replace: false, password: password.trim() || undefined }),
      'Доступ подтверждён',
    );
    if (ok) onClose();
  }

  return (
    <Modal open title={user.status === 'dismissed' ? 'Возобновить работу сотрудника' : user.status === 'blocked' ? 'Возобновить доступ' : 'Подтверждение доступа'} onClose={onClose}>
      <p>
        <b>{user.fullName}</b> · {user.login}
      </p>
      <form onSubmit={submit}>
        {user.position !== 'director' && (
          <div className="field">
            <label className="field__label">Подтверждённая должность</label>
            <select value={choices.some((item) => item.code === position) ? position : choices[0]?.code || ''} onChange={(event) => setPosition(event.target.value)}>
              {choices.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.title}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="field">
          <label className="field__label">{user.passwordSet === false ? 'Пароль для входа' : 'Новый пароль — если нужно сменить'}</label>
          <input
            className="input"
            type="password"
            autoComplete="new-password"
            minLength={user.passwordSet === false ? 4 : undefined}
            required={user.passwordSet === false}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>
        <div className="field">
          <label className="field__label">Основание допуска</label>
          <textarea className="input" required minLength={5} maxLength={2000} rows={3} value={reason} onChange={(event) => setReason(event.target.value)} />
        </div>
        <p className="text-muted">На одной должности может быть несколько сотрудников. Прежние люди и их документы остаются.</p>
        <button className="btn btn--primary" type="submit">
          Подтвердить доступ
        </button>
      </form>
    </Modal>
  );
}

export function RejectDialog({ id, actor, onClose }: { id: string; actor: AccessActor; onClose: () => void }) {
  const { command } = useAccess();
  const [reason, setReason] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (actor !== 'owner' && actor !== 'director') return;
    const ok = await command(() => rejectAccess(id, reason), 'Заявка отклонена');
    if (ok) onClose();
  }

  return (
    <Modal open title="Отклонить заявку" onClose={onClose}>
      <form onSubmit={submit}>
        <div className="field">
          <label className="field__label">Причина</label>
          <textarea className="input" required minLength={5} rows={3} value={reason} onChange={(event) => setReason(event.target.value)} />
        </div>
        <button className="btn btn--primary" type="submit">
          Отклонить заявку
        </button>
      </form>
    </Modal>
  );
}
