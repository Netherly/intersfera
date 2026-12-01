import { useAuth } from '@/lib/auth';
import { workplaceOf } from '@/lib/workplace';

export function TaskQueue() {
  const { user } = useAuth();
  const director = workplaceOf(user) === 'director';

  return (
    <div>
      <div className="page-eyebrow">{director ? 'Контроль компании' : 'Личная очередь'}</div>
      <h1 className="page-title">{director ? 'Общая очередь' : 'Мои задачи'}</h1>
      <p className="text-muted" style={{ marginTop: -8, marginBottom: 16 }}>
        Обращения, запросы и задачи подразделений с переходом к исходной карточке.
      </p>
      <div className="card">
        <p>В очереди пока нет задач.</p>
        <p className="text-muted">Сюда соберутся дела модулей, когда их экраны будут перенесены. Счётчики в меню пока не из чего считать.</p>
      </div>
    </div>
  );
}

export function PlatformDesk() {
  return (
    <div>
      <div className="page-eyebrow">Руководитель</div>
      <h1 className="page-title">Общий пульт Фоменко</h1>
      <p className="text-muted" style={{ marginTop: -8, marginBottom: 16 }}>
        Сводка по компании: сроки, загрузка и то, что требует решения директора.
      </p>
      <div className="card">
        <p>Пульт откроется по собранным модулям.</p>
        <p className="text-muted">Сейчас из него видны делопроизводство и заглушки остальных отделов.</p>
      </div>
    </div>
  );
}
