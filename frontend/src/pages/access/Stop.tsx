import { pauseAccess, resumeAccess } from '@/access/api';
import { accessTime } from '@/access/model';
import { useAccess } from '@/access/store';
import { AccessNote } from '@/pages/access/parts';

export function AccessStop() {
  const { state, ready, command } = useAccess();
  const emergency = state.emergency;
  const active = emergency?.active ?? false;
  const staff = state.users.filter((user) => user.position !== 'owner' && user.status === 'active').length;

  function toggle() {
    void command(
      () => (active ? resumeAccess('Доступ к СЭД восстановлен владельцем') : pauseAccess('Блокировка владельцем платформы')),
      active ? 'Общий доступ восстановлен' : 'Все сотрудники, включая руководителя, отключены от СЭД',
    );
  }

  return (
    <div>
      <div className="page-eyebrow">Личный аварийный доступ</div>
      <h1 className="page-title">Пульт владельца платформы</h1>
      <p className="text-muted">Личный аварийный доступ с приоритетом над руководителем.</p>
      <AccessNote>
        {active
          ? 'Рабочий доступ приостановлен. Блокировка распространяется на всех сотрудников, включая руководителя. Владелец сохраняет отдельный доступ к восстановлению.'
          : 'СЭД доступна сотрудникам. Блокировка распространяется на всех сотрудников, включая руководителя. Владелец сохраняет отдельный доступ к восстановлению.'}
      </AccessNote>
      <section className="card desk-panel">
        <div className="desk-panel__head">
          <div>
            <h2>Аварийная блокировка</h2>
            <p>{active ? 'Доступ ко всей СЭД временно приостановлен' : 'Действует на доступ к СЭД. Компьютер и другие программы эта кнопка не блокирует.'}</p>
          </div>
        </div>
        <div className="desk-toolbar">
          <p>
            Действующих сотрудников: <b>{staff}</b>
            {active && emergency ? <> · Завершено входов: <b>{emergency.revoked}</b></> : null}
            {!ready && <span className="text-muted"> · загрузка</span>}
          </p>
        </div>
        {active && emergency && (
          <p className="desk-fence">
            Приостановлено: {accessTime(emergency.startedAt)} · {emergency.startedByName}. Кто может восстановить: {emergency.authority === 'owner' ? 'только владелец' : 'владелец или руководитель'}.
          </p>
        )}
        <div className="office-actions" style={{ padding: '0 21px 18px' }}>
          <button className="btn btn--primary" type="button" onClick={toggle}>
            {active ? 'Восстановить доступ к СЭД' : 'Заблокировать всех, включая руководителя'}
          </button>
        </div>
        <p className="desk-fence">Документы и история сохраняются. После восстановления нужен новый личный вход. Индивидуально отключённые записи остаются заблокированными.</p>
      </section>
      <section className="card desk-panel">
        <div className="desk-panel__head">
          <div>
            <h2>Правила владельческого доступа</h2>
            <p>Руководитель не может отключить владельца и снять его блокировку.</p>
          </div>
        </div>
        <div className="desk-fence">
          Владелец входит отдельно и не попадает под общую блокировку. После восстановления сотрудники входят заново. Индивидуально отключённые записи остаются заблокированными.
        </div>
      </section>
    </div>
  );
}
