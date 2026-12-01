import { accessTime } from '@/access/model';
import { useAccess } from '@/access/store';

export function AccessAudit() {
  const { state } = useAccess();
  const rows = state.audit.slice().reverse();

  return (
    <div>
      <div className="page-eyebrow">История управления доступом</div>
      <h1 className="page-title">Автор и время блокировок, восстановлений и назначений</h1>
      <section className="desk-panel">
        <div className="desk-panel__head">
          <div>
            <h2>Журнал</h2>
            <p>Автора определяет сеанс, из которого сделано действие.</p>
          </div>
        </div>
        <table className="table">
          <thead>
            <tr>
              <th>Когда</th>
              <th>Кто</th>
              <th>Действие</th>
              <th>Основание</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((event, index) => (
              <tr key={`${event.at}-${index}`}>
                <td>{accessTime(event.at)}</td>
                <td>
                  {event.actorName}
                  <div className="text-muted">{event.actorUserId || 'Демонстрация'}</div>
                </td>
                <td>{event.event}</td>
                <td>{event.detail}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={4} className="text-muted">
                  Записей пока нет.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}
