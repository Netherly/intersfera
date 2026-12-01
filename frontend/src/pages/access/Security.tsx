import { Link } from 'react-router-dom';
import { pauseAccess, resumeAccess } from '@/access/api';
import { accessTime } from '@/access/model';
import { useAccess } from '@/access/store';
import { AccessNote } from '@/pages/access/parts';

const MEASURES: [string, string, string][] = [
  ['Личная регистрация и должность', 'Заявка, проверка и отдельный идентификатор человека', 'Вход под личной учётной записью; полномочия проверяются сервером'],
  ['Отключение одной кнопкой', 'Блокировка записи и отзыв всех её демосеансов', 'Запрет новых запросов, отзыв всех сеансов и обновления токенов на устройствах'],
  ['Аварийная приостановка всех устройств', 'Общий стоп, отзыв демосеансов и восстановление одной кнопкой', 'Сервер блокирует рабочие запросы и файлы; отдельный защищённый канал восстановления у владельца'],
  ['Авторство действий', 'Новые записи содержат идентификатор, логин и должность', 'Неизменяемый журнал; сервер определяет автора по сеансу'],
  ['Скриншоты в браузере', 'Системный захват экрана не блокируется', 'Размещение на сервере не меняет ограничения браузера'],
  ['Скачивание и печать', 'Показаны существующие рабочие действия', 'Выдача по правам, журнал выгрузок, проверка доступа при получении файлов'],
];

export function AccessSecurity() {
  const { state, actor, command } = useAccess();
  const emergency = state.emergency;
  const active = emergency?.active ?? false;

  function toggle() {
    if (actor !== 'director') return;
    void command(
      () => (active ? resumeAccess('Восстановлена возможность личного входа') : pauseAccess('Аварийная приостановка доступа ко всей СЭД')),
      active ? 'Возможность личного входа восстановлена' : 'Доступ ко всей СЭД приостановлен',
    );
  }

  return (
    <div>
      <div className="page-eyebrow">Защита информации</div>
      <h1 className="page-title">Личные доступы, прекращение сеансов и защита отображаемых данных</h1>
      <AccessNote>Кнопка останавливает вход в СЭД на сервере. Компьютер и другие программы она не блокирует.</AccessNote>
      <section className="card desk-panel">
        <div className="desk-panel__head">
          <div>
            <h2>Аварийное управление доступом</h2>
            <p>{active ? 'Доступ ко всей СЭД временно приостановлен' : 'Общий доступ работает'}</p>
          </div>
        </div>
        <div className="desk-fence">
          Одна команда приостанавливает вход в СЭД и завершает текущие сеансы сотрудников. Учётные записи, документы, сроки и назначения сохраняются.
          {active && emergency && (
            <>
              {' '}
              Приостановлено: {accessTime(emergency.startedAt)} · {emergency.startedByName}. Завершено входов: {emergency.revoked}.
            </>
          )}
        </div>
        <div className="office-actions" style={{ padding: '0 21px 18px' }}>
          {actor === 'director' && (
            <button className="btn btn--primary" type="button" onClick={toggle}>
              {active ? 'Восстановить доступ' : 'Приостановить доступ всем'}
            </button>
          )}
          {actor === 'owner' && <Link className="btn btn--primary" to="/platform/stop">Аварийный пульт владельца</Link>}
        </div>
        <p className="desk-fence">После восстановления действующие сотрудники входят заново. Индивидуальные блокировки сохраняются. Блокировку владельца руководитель отсюда снять не может.</p>
      </section>
      <section className="card desk-panel">
        <div className="desk-panel__head">
          <div>
            <h2>Что предусмотрено</h2>
            <p>Уровень реализации указан для каждой меры</p>
          </div>
        </div>
        <table className="table">
          <thead>
            <tr>
              <th>Мера</th>
              <th>В демоверсии</th>
              <th>В рабочей системе</th>
            </tr>
          </thead>
          <tbody>
            {MEASURES.map(([name, demo, live]) => (
              <tr key={name}>
                <td>{name}</td>
                <td>{demo}</td>
                <td>{live}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <div className="office-box">
        <h2>Граница защиты</h2>
        <p>Блокировка учётной записи запрещает последующее получение данных. Она не удаляет документы, ранее сохранённые вне СЭД. Страница в браузере не может надёжно запретить системный скриншот или съёмку другим устройством.</p>
        <p>При серверной реализации проверка активности сотрудника и прав обязательна для каждого запроса, загрузки файла и обновления сеанса.</p>
      </div>
    </div>
  );
}
