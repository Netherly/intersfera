import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '@/lib/api';
import { formatDate, getApiError } from '@/lib/format';
import { StatusBadge } from '@/components/StatusBadge';
import { AppealListItem, DashboardData, Paginated } from '@/types';

function PageHead({ title, note }: { title: string; note: string }) {
  return (
    <>
      <div className="page-eyebrow">Делопроизводство</div>
      <h1 className="page-title">{title}</h1>
      <p className="text-muted" style={{ marginTop: -8, marginBottom: 16 }}>
        {note}
      </p>
    </>
  );
}

export function OfficeControl() {
  const navigate = useNavigate();
  const [rows, setRows] = useState<AppealListItem[]>([]);
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    api
      .get<Paginated<AppealListItem>>('/appeals', { params: { page: 1, pageSize: 100 } })
      .then((res) => {
        const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Moscow' }).format(new Date());
        setRows(
          res.data.items.filter((row) => {
            if (row.status === 'Завершено') return false;
            const late = Boolean(row.reply_deadline && row.reply_deadline < today);
            return late || !row.assignee_id || !row.reply_deadline || row.status === 'На согласовании';
          }),
        );
      })
      .catch((err) => setError(getApiError(err, 'Не удалось открыть контроль')))
      .finally(() => setLoaded(true));
  }, []);

  return (
    <div>
      <PageHead
        title="Контроль документов"
        note="Просроченные, без срока, без ответственного и ожидающие согласования."
      />
      {error && <p className="status-error">{error}</p>}
      {!error && !loaded && <p className="text-muted">Загрузка…</p>}
      {loaded && !error && rows.length === 0 && <div className="card">На контроле ничего нет.</div>}
      {rows.length > 0 && (
        <div className="card" style={{ padding: 0 }}>
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>Номер</th>
                  <th>Дата</th>
                  <th>Отправитель</th>
                  <th>Срок</th>
                  <th>Статус</th>
                  <th>Ответственный</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Moscow' }).format(new Date());
                  const late = Boolean(row.reply_deadline && row.reply_deadline < today && row.status !== 'Завершено');
                  return (
                    <tr key={row.id} className="row-link" onClick={() => navigate(`/appeals/${row.id}`)}>
                      <td>{row.incoming_number}</td>
                      <td>{formatDate(row.appeal_date)}</td>
                      <td>{row.sender}</td>
                      <td className={late ? 'status-error' : undefined}>
                        {row.reply_deadline ? formatDate(row.reply_deadline) : 'Срок не указан'}
                      </td>
                      <td>
                        <StatusBadge status={row.status} />
                      </td>
                      <td>{row.assignee?.full_name || 'Не назначен'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export function OfficeRequests() {
  return (
    <div>
      <PageHead
        title="Запросы"
        note="Задания между отделами по конкретному обращению. Чужой модуль при этом не открывается."
      />
      <div className="card">
        <p>Запросов пока нет.</p>
        <p className="text-muted">Отправка запроса в другой отдел появится вместе с этим процессом из задания.</p>
      </div>
    </div>
  );
}

export function OfficeOverview() {
  const navigate = useNavigate();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get<DashboardData>('/dashboard')
      .then((res) => setData(res.data))
      .catch((err) => setError(getApiError(err, 'Не удалось открыть обзор')));
  }, []);

  return (
    <div>
      <PageHead title="Обзор Фоменко" note="Сроки, обращения без ответственного и документы, которые ждут действия." />
      {error && <p className="status-error">{error}</p>}
      {!error && !data && <p className="text-muted">Загрузка…</p>}
      {data && (
        <>
          <div className="stats-grid">
            <button className="stat-card" type="button" onClick={() => navigate('/control')}>
              <div className="stat-card__label">Срок ответа прошёл</div>
              <div className="stat-card__value">{data.overdue}</div>
            </button>
            <button className="stat-card" type="button" onClick={() => navigate('/appeals?unassigned=1')}>
              <div className="stat-card__label">Без ответственного</div>
              <div className="stat-card__value">{data.unassigned}</div>
            </button>
            <button className="stat-card" type="button" onClick={() => navigate('/appeals?status=Новое')}>
              <div className="stat-card__label">Новые</div>
              <div className="stat-card__value">{data.by_status.find((row) => row.status === 'Новое')?.count ?? 0}</div>
            </button>
            <button className="stat-card" type="button" onClick={() => navigate('/appeals?direction=outgoing')}>
              <div className="stat-card__label">Исходящие</div>
              <div className="stat-card__value">{data.outgoing}</div>
            </button>
          </div>
          <div className="card" style={{ padding: 0 }}>
            <div style={{ padding: '16px 20px 8px' }}>
              <h2 style={{ fontSize: 18, fontWeight: 650, margin: 0 }}>Документы на контроле</h2>
            </div>
            {data.deadlines.length === 0 && <p className="text-muted" style={{ padding: '0 20px 16px' }}>Таких документов нет.</p>}
            {data.deadlines.length > 0 && (
              <div className="table-scroll">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Номер</th>
                      <th>Отправитель</th>
                      <th>Срок</th>
                      <th>Статус</th>
                      <th>Ответственный</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.deadlines.map((row) => (
                      <tr key={row.id} className="row-link" onClick={() => navigate(`/appeals/${row.id}`)}>
                        <td>{row.incoming_number}</td>
                        <td>{row.sender}</td>
                        <td className={row.overdue ? 'status-error' : undefined}>
                          {row.reply_deadline ? formatDate(row.reply_deadline) : ''}
                        </td>
                        <td>
                          <StatusBadge status={row.status} />
                        </td>
                        <td>{row.assignee || 'Не назначен'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
