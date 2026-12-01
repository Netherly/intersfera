import { isLate, moscowToday } from '@/office/model';
import { useOffice } from '@/office/store';
import { DESK_ICONS, DeskIcon, PageIntro } from './parts';

export function OfficeOverview() {
  const { state, staff } = useOffice();
  const today = moscowToday();
  const incoming = state.docs.filter((doc) => doc.direction === 'incoming');
  const active = incoming.filter((doc) => doc.requiresAnswer && !['closed', 'sent'].includes(doc.flow));
  const late = active.filter((doc) => isLate(doc, today));
  const unassigned = active.filter((doc) => !doc.assignee || !doc.due);
  const completed = incoming.filter((doc) => {
    const outgoing = state.docs.find((item) => item.id === doc.answerOutgoingId);
    return Boolean(outgoing?.dispatch);
  });
  const onTime = completed.filter((doc) => {
    const outgoing = state.docs.find((item) => item.id === doc.answerOutgoingId);
    return Boolean(doc.due && outgoing?.dispatch && outgoing.dispatch.date <= doc.due);
  });
  const people = staff.map((person) => ({
    person: person.id,
    title: person.title,
    main: active.filter((doc) => doc.assignee === person.id).length,
    co: active.filter((doc) => doc.coAssignees.includes(person.id)).length,
    late: active.filter((doc) => doc.assignee === person.id && isLate(doc, today)).length,
  }));

  return (
    <div>
      <PageIntro
        eyebrow="Делопроизводство"
        title="Обзор"
        note="Сроки, обращения без ответственного и ответы, которые уже направлены."
      />
      <div className="stats-grid desk-stats">
        <article className="stat-card">
          <div className="stat-card__label">
            В работе
            <DeskIcon d={DESK_ICONS.doc} />
          </div>
          <div className="stat-card__value">{active.length}</div>
          <small>Входящие, по которым ещё нужен ответ</small>
        </article>
        <article className="stat-card stat-card--alert">
          <div className="stat-card__label">
            Просрочено
            <DeskIcon d={DESK_ICONS.clock} />
          </div>
          <div className="stat-card__value">{late.length}</div>
          <small>Срок ответа уже прошёл</small>
        </article>
        <article className="stat-card">
          <div className="stat-card__label">
            Без исполнителя или срока
            <DeskIcon d={DESK_ICONS.doc} />
          </div>
          <div className="stat-card__value">{unassigned.length}</div>
          <small>Нужно распределить</small>
        </article>
        <article className="stat-card">
          <div className="stat-card__label">
            В срок / всего направлено
            <DeskIcon d={DESK_ICONS.check} />
          </div>
          <div className="stat-card__value">
            {onTime.length}/{completed.length}
          </div>
          <small>По дате отправки</small>
        </article>
      </div>
      <section className="card desk-panel">
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>Сотрудник</th>
                <th>Основных поручений</th>
                <th>Соисполнение</th>
                <th>Просрочено</th>
              </tr>
            </thead>
            <tbody>
              {people.map((row) => (
                <tr key={row.person}>
                  <td>{row.title}</td>
                  <td>{row.main}</td>
                  <td>{row.co}</td>
                  <td>{row.late}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
