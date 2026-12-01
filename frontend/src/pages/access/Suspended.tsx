import { Link } from 'react-router-dom';
import { useAccess } from '@/access/store';
import { accessTime } from '@/access/model';

export function AccessSuspended() {
  const { state, actor } = useAccess();
  const emergency = state.emergency;
  const ownerStop = emergency?.authority === 'owner';

  return (
    <div>
      <div className="page-eyebrow">Общая приостановка</div>
      <h1 className="page-title">{ownerStop ? 'Доступ приостановлен владельцем платформы' : 'Доступ к СЭД временно приостановлен'}</h1>
      <section className="desk-panel">
        <div className="desk-panel__head">
          <div>
            <h2>Рабочие сеансы прекращены</h2>
            <p>Документы и назначения сохранены. После восстановления потребуется новый личный вход.</p>
          </div>
        </div>
        {emergency && (
          <p>
            {accessTime(emergency.startedAt)} · {emergency.startedByName}. {emergency.reason}
          </p>
        )}
        {actor === 'director' && !ownerStop && (
          <Link className="btn btn--primary" to="/platform/security">
            Управление восстановлением
          </Link>
        )}
        {actor === 'director' && ownerStop && <p>У руководителя нет полномочий снять блокировку владельца. Восстановление выполняет владелец платформы.</p>}
        {actor === 'staff' && <p>Возможность входа восстановит руководитель.</p>}
      </section>
    </div>
  );
}
