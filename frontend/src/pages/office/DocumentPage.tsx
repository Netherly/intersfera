import { FormEvent, ReactNode, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { formatDateTime } from '@/lib/format';
import {
  ACTOR_LABEL,
  DOCUMENT_KINDS,
  REPLY_CHANNELS,
  SIGNERS,
  canRead,
  findDoc,
  moscowToday,
  type OfficeFile,
  personTitle,
  signerTitle,
} from '@/office/model';
import { downloadBlob, getBlob } from '@/office/files';
import { letterFileName } from '@/office/letterhead';
import { useOffice } from '@/office/store';
import { FileDownload, StatusPill, captureFiles } from './parts';

export function OfficeDocument() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { state, actor, staff, staffId, ready, command } = useOffice();
  const doc = findDoc(state, id);
  const historyIndex = (window.history.state as { idx?: number } | null)?.idx;
  function goBack() {
    if (typeof historyIndex === 'number' && historyIndex > 0) {
      navigate(-1);
      return;
    }
    if (actor === 'executor') navigate('/appeals?scope=mine');
    else if (doc?.direction === 'outgoing') navigate('/appeals?direction=outgoing');
    else navigate('/appeals');
  }
  if (!ready) {
    return <div className="card">Загрузка…</div>;
  }
  if (!doc || !canRead(state, doc, actor, staffId)) {
    return (
      <div className="card">
        <button className="office-back" type="button" onClick={goBack}>
          ← Назад
        </button>
        <p>Документ недоступен для этой должности.</p>
      </div>
    );
  }

  const incoming = doc.incomingId ? findDoc(state, doc.incomingId) : undefined;
  const outgoing = doc.answerOutgoingId ? findDoc(state, doc.answerOutgoingId) : undefined;
  const clerk = actor === 'clerk';
  const mine = doc.assignee === staffId;

  const canEditCard = clerk && !['sent', 'closed'].includes(doc.flow) && (doc.direction === 'incoming' ? !doc.answerOutgoingId : doc.flow === 'draft');
  const canAssign = clerk && doc.direction === 'incoming' && !doc.answerOutgoingId && !['sent', 'closed'].includes(doc.flow);
  const projectDate = projectDue(doc.due, doc.date);

  return (
    <div className="office-card">
      <button className="office-back" type="button" onClick={goBack}>
        ← Назад
      </button>
      <div className="page-header desk-head">
        <div>
          <div className="page-eyebrow">
            {doc.number} · {ruDate(doc.date)}
          </div>
          <h1 className="page-title">{doc.subject}</h1>
          <StatusPill flow={doc.flow}>{doc.status}</StatusPill>
        </div>
      </div>

      {doc.flow === 'revision' && doc.returnNote && (
        <section className="office-remark">
          <b>Замечание делопроизводителя</b>
          <p>{doc.returnNote}</p>
        </section>
      )}

      <section className="card office-facts">
        <Fact label="Вид документа" value={doc.documentKind || 'Не указан'} />
        <Fact label={doc.direction === 'incoming' ? 'Заявитель / отправитель' : 'Адресат'} value={doc.party} />
        <Fact label="Ответственный исполнитель" value={doc.assignee ? personTitle(doc.assignee, staff) : doc.direction === 'incoming' ? 'Не назначен' : 'Делопроизводитель'} />
        <Fact label="Срок и контроль" value={doc.due ? `Ответ до ${ruDate(doc.due)}` : 'Требуется назначить срок'} />
        <Fact label="Способ ответа" value={doc.replyChannel || doc.channel || 'Не указан'} />
        <Fact label="Адрес направления" value={doc.address || 'Требует уточнения'} />
        <Fact label="Номер корреспондента" value={doc.externalNumber || '—'} />
        <Fact label="Подписант" value={signerTitle(doc.signerId) || '—'} />
      </section>

      {doc.direction === 'incoming' && (
        <section className="office-box">
          <h2>Подготовка общего ответа</h2>
          <div className="office-stage">
            <div>
              <small>Ответственный за проект</small>
              <b>{doc.assignee ? personTitle(doc.assignee, staff) : 'Не назначен'}</b>
            </div>
            <div>
              <small>Проект для делопроизводителя</small>
              <b>{projectDate}</b>
            </div>
            <div>
              <small>Окончательный срок ответа</small>
              <b>{doc.due ? ruDate(doc.due) : 'Срок уточняется'}</b>
            </div>
          </div>
          {doc.coAssignees.length > 0 ? (
            <ul className="office-co">
              {doc.coAssignees.map((person) => (
                <li key={person}>
                  <b>{personTitle(person, staff)}</b>
                  <span className="office-pill office-pill--amber">Ждём сведения</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted">Проект готовит ответственный исполнитель.</p>
          )}
        </section>
      )}

      {doc.task && (
        <section className="office-box">
          <h2>Поручение делопроизводителя</h2>
          <p>{doc.task}</p>
        </section>
      )}

      {doc.direction === 'incoming' && (
        <section id="office-files" className="office-box">
          <h2>Скан и исходные материалы</h2>
          <FileList files={doc.files} />
        </section>
      )}

      <div className="office-actions">
        {canEditCard && (
          <>
            <button className="btn" type="button" onClick={() => jump('office-kind')}>
              Уточнить вид документа
            </button>
            <button className="btn" type="button" onClick={() => jump('office-party')}>
              Уточнить корреспондента
            </button>
          </>
        )}
        {canAssign && (
          <button className="btn btn--primary" type="button" onClick={() => jump('office-assign')}>
            {doc.assignee ? 'Изменить поручение' : 'Назначить исполнителя'}
          </button>
        )}
        {canAssign && (
          <button className="btn" type="button" onClick={() => jump('office-scan')}>
            Приложить скан
          </button>
        )}
        {canAssign && (
          <button className="btn" type="button" onClick={() => jump('office-reply')}>
            Способ и адрес ответа
          </button>
        )}
        {mine && doc.direction === 'incoming' && doc.flow === 'assigned' && (
          <button className="btn" type="button" onClick={() => void command('takeDocument', { id: doc.id }, 'Обращение принято в работу')}>
            Принять в работу
          </button>
        )}
        {mine && doc.direction === 'incoming' && ['assigned', 'inwork', 'revision'].includes(doc.flow) && (
          <button className="btn btn--primary" type="button" onClick={() => jump('office-draft')}>
            Передать проект Word
          </button>
        )}
        {clerk && doc.flow === 'review' && (
          <button className="btn btn--primary" type="button" onClick={() => jump('office-review')}>
            Принять проект в оформление
          </button>
        )}
        {clerk && doc.direction === 'outgoing' && ['draft', 'preparing', 'approved', 'deliveryFailed'].includes(doc.flow) && (
          <button className="btn btn--primary" type="button" onClick={() => jump('office-outgoing')}>
            Оформить ответ
          </button>
        )}
        {clerk && doc.direction === 'outgoing' && doc.flow === 'approved' && (
          <button className="btn btn--primary" type="button" onClick={() => jump('office-send')}>
            Подтвердить отправку
          </button>
        )}
        {clerk && doc.direction === 'outgoing' && doc.flow === 'sent' && (
          <button className="btn" type="button" onClick={() => jump('office-delivery')}>
            Зафиксировать доставку
          </button>
        )}
        {clerk && doc.direction === 'outgoing' && doc.flow === 'deliveryFailed' && (
          <button className="btn btn--primary" type="button" onClick={() => jump('office-retry')}>
            Повторить отправку
          </button>
        )}
        {doc.direction === 'incoming' && (
          <button className="btn" type="button" onClick={() => navigate('/requests')}>
            Запросить сведения у коллег
          </button>
        )}
      </div>

      {canEditCard && <KindForm key={`${doc.id}-kind`} id={doc.id} kind={doc.documentKind} />}
      {canEditCard && <PartyForm key={`${doc.id}-party`} id={doc.id} party={doc.party} correspondentId={doc.correspondentId} />}
      {canAssign && <ReplyForm key={`${doc.id}-reply`} id={doc.id} channel={doc.replyChannel || 'Почта России'} address={doc.address} />}
      {canAssign && <ScanForm key={`${doc.id}-scan`} id={doc.id} />}

      {canAssign && (
        <AssignForm key={doc.id} id={doc.id} initialDue={doc.due} initialAssignee={doc.assignee} initialTask={doc.task} initialCo={doc.coAssignees} />
      )}

      {mine && doc.direction === 'incoming' && ['assigned', 'inwork', 'revision'].includes(doc.flow) && (
        <DraftForm key={`${doc.id}-${doc.flow}`} id={doc.id} flow={doc.flow} initialText={doc.draftText} />
      )}

      {doc.direction === 'incoming' && (
        <section className="office-box">
          <h2>Проект ответа исполнителя · Word</h2>
          {(doc.draftText || doc.draftFiles.length > 0) && (
            <p>
              <b>Сохранён рабочий проект.</b> {doc.draftText}
            </p>
          )}
          {doc.draftFiles.length > 0 && <FileList files={doc.draftFiles} />}
          {doc.versions.length === 0 && <p className="text-muted">Проект Word ещё не передан делопроизводителю.</p>}
          {doc.versions.map((version, index) => (
            <p key={version.id}>
              <b>Версия {index + 1}.</b> {version.text || 'Без комментария'} · {version.files.map((file) => file.name).join(', ')}
            </p>
          ))}
        </section>
      )}

      {outgoing && (
        <section className="office-box">
          <h2>Связанный исходящий ответ</h2>
          <p>
            <Link to={`/appeals/${outgoing.id}`}>
              {outgoing.number} · {outgoing.status}
            </Link>
          </p>
          <p>
            Адресат: {outgoing.party}
            {outgoing.address ? ` · ${outgoing.address}` : ''}
          </p>
        </section>
      )}
      {incoming && (
        <p>
          <Link className="btn" to={`/appeals/${incoming.id}`}>
            Открыть исходное обращение {incoming.number}
          </Link>
        </p>
      )}
      {doc.dispatch && (
        <section className="office-box">
          <h2>Подтверждение направления</h2>
          <p>
            {ruDate(doc.dispatch.date)} · {doc.dispatch.channel}
          </p>
        </section>
      )}
      {doc.delivery && (
        <section className="office-remark">
          <b>{doc.delivery.result === 'delivered' ? 'Доставлено' : 'Не доставлено'}</b>
          <p>{doc.delivery.note || 'Без комментария'}</p>
        </section>
      )}

      {clerk && doc.flow === 'review' && (
        <section id="office-review" className="office-box">
          <h2>Следующий шаг</h2>
          <p>Проект Word передан. Примите его в оформление или верните с замечанием.</p>
          <div className="office-form__actions">
            <button
              className="btn btn--primary"
              type="button"
              onClick={() => {
                void command('acceptProject', { id: doc.id }, 'Проект принят в оформление').then((nextId) => {
                  if (nextId && nextId !== 'ok') navigate(`/appeals/${nextId}`);
                });
              }}
            >
              Принять в оформление
            </button>
          </div>
          <ReturnForm id={doc.id} />
        </section>
      )}

      {doc.direction === 'outgoing' && doc.files.length > 0 && (
        <section className="office-box">
          <h2>Файлы исходящего</h2>
          <FileList files={doc.files} />
        </section>
      )}

      {clerk && doc.direction === 'outgoing' && ['draft', 'preparing', 'approved', 'deliveryFailed'].includes(doc.flow) && (
        <OutgoingForm
          key={doc.id}
          id={doc.id}
          number={doc.number}
          channel={doc.replyChannel || 'Почта России'}
          address={doc.address}
          signerId={doc.signerId}
          letterhead={doc.letterhead}
          ready={doc.flow === 'approved'}
          initialBody={doc.letterBody || incoming?.versions.at(-1)?.text || ''}
        />
      )}

      {clerk && doc.direction === 'outgoing' && doc.flow === 'approved' && <SendForm id={doc.id} channel={doc.replyChannel || 'Почта России'} />}
      {clerk && doc.direction === 'outgoing' && doc.flow === 'sent' && <DeliveryForm id={doc.id} />}
      {clerk && doc.direction === 'outgoing' && doc.flow === 'deliveryFailed' && <RetryForm id={doc.id} />}

      {actor === 'director' && (
        <p className="desk-fence">Регистрацию, поручение, бланк и отправку выполняет делопроизводитель. Здесь виден тот же журнал.</p>
      )}

      <details className="office-history-fold">
        <summary>История документа</summary>
        {doc.events.length === 0 && <p className="text-muted">Событий пока нет.</p>}
        <ul className="office-history">
          {[...doc.events].reverse().map((event, index) => (
            <li key={`${event.at}-${index}`}>
              <b>{event.event}</b>
              <small>
                {event.actorName || ACTOR_LABEL[event.actor]} · {formatDateTime(event.at)}
                {event.detail ? ` · ${event.detail}` : ''}
              </small>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

function ruDate(iso: string) {
  return iso ? iso.split('-').reverse().join('.') : '';
}

function projectDue(due: string, registered: string) {
  if (!due) return 'Срок уточняется';
  const date = new Date(`${due}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() - 2);
  const iso = date.toISOString().slice(0, 10);
  return ruDate(iso < registered ? registered : iso);
}

function jump(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function Fact({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <small>{label}</small>
      <b>{value}</b>
    </div>
  );
}

function FileList({ files }: { files: { id: string; name: string; kind: string; size?: number }[] }) {
  if (files.length === 0) return <p className="text-muted">Файлы пока не приложены.</p>;
  return (
    <ul className="office-files">
      {files.map((file) => (
        <li key={file.id}>
          <b>{file.name}</b>
          <FileDownload file={file} />
          <small>
            {file.kind === 'word' ? 'Word' : file.kind === 'scan' ? 'Скан' : 'Файл'}
            {file.size ? ` · ${Math.max(1, Math.ceil(file.size / 1024))} КБ` : ''}
          </small>
        </li>
      ))}
    </ul>
  );
}

function KindForm({ id, kind }: { id: string; kind: string }) {
  const { command } = useOffice();
  const [value, setValue] = useState(kind || DOCUMENT_KINDS[0]);
  return (
    <section id="office-kind" className="office-box">
      <h2>Вид документа</h2>
      <form
        className="office-form"
        onSubmit={(event) => {
          event.preventDefault();
          void command('clarifyKind', { id, kind: value }, 'Вид документа сохранён');
        }}
      >
        <select className="input" aria-label="Вид документа" value={value} onChange={(event) => setValue(event.target.value)}>
          {DOCUMENT_KINDS.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
        <button className="btn" type="submit">
          Сохранить вид документа
        </button>
      </form>
    </section>
  );
}

function PartyForm({ id, party, correspondentId }: { id: string; party: string; correspondentId: string }) {
  const { state, command } = useOffice();
  const [selected, setSelected] = useState(correspondentId || 'other');
  const [name, setName] = useState(party);
  return (
    <section id="office-party" className="office-box">
      <h2>Корреспондент документа</h2>
      <form
        className="office-form"
        onSubmit={(event) => {
          event.preventDefault();
          void command('clarifyCorrespondent', { id, input: { correspondentId: selected, party: name } }, 'Корреспондент сохранён');
        }}
      >
        <select
          className="input"
          aria-label="Корреспондент"
          value={selected}
          onChange={(event) => {
            const next = event.target.value;
            setSelected(next);
            const row = state.correspondents.find((item) => item.id === next);
            if (row) setName(row.name);
          }}
        >
          {state.correspondents.map((item) => (
            <option key={item.id} value={item.id}>
              {item.group} · {item.name}
            </option>
          ))}
          <option value="other">Другой корреспондент</option>
        </select>
        <input className="input" aria-label="Наименование" value={name} onChange={(event) => setName(event.target.value)} required />
        <button className="btn" type="submit">
          Сохранить корреспондента
        </button>
      </form>
    </section>
  );
}

function ReplyForm({ id, channel, address }: { id: string; channel: string; address: string }) {
  const { command } = useOffice();
  const [way, setWay] = useState(channel);
  const [place, setPlace] = useState(address);
  return (
    <section id="office-reply" className="office-box">
      <h2>Способ и адрес ответа</h2>
      <form
        className="office-form"
        onSubmit={(event) => {
          event.preventDefault();
          void command('clarifyReply', { id, input: { replyChannel: way, address: place } }, 'Способ ответа сохранён');
        }}
      >
        <select className="input" aria-label="Способ ответа" value={way} onChange={(event) => setWay(event.target.value)}>
          {REPLY_CHANNELS.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
        <input className="input" aria-label="Адрес ответа" value={place} onChange={(event) => setPlace(event.target.value)} />
        <button className="btn" type="submit">
          Сохранить способ ответа
        </button>
      </form>
    </section>
  );
}

function ScanForm({ id }: { id: string }) {
  const { command } = useOffice();
  return (
    <section id="office-scan" className="office-box">
      <h2>Приложить скан</h2>
      <div className="office-form">
        <input
          className="input"
          type="file"
          aria-label="Скан документа"
          onChange={(event) => {
            captureFiles(event.target.files, 'scan')
              .then((files) => {
                if (files.length) void command('attachMaterials', { id, files }, 'Материалы приложены');
              })
              .catch((error: unknown) => window.alert(error instanceof Error ? error.message : 'Не удалось приложить файл'));
          }}
        />
      </div>
    </section>
  );
}

function AssignForm({
  id,
  initialAssignee,
  initialDue,
  initialTask,
  initialCo,
}: {
  id: string;
  initialAssignee: string;
  initialDue: string;
  initialTask: string;
  initialCo: string[];
}) {
  const { staff, command } = useOffice();
  const [assignee, setAssignee] = useState(initialAssignee || staff[0]?.id || '');
  const [due, setDue] = useState(initialDue);
  const [task, setTask] = useState(initialTask);
  const [reason, setReason] = useState('');
  const [co, setCo] = useState<string[]>(initialCo);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void command('assignDocument', { id, input: { assignee, coAssignees: co, task, due, changeReason: reason } }, 'Поручение сохранено');
  }

  return (
    <section id="office-assign" className="office-box">
      <h2>Поручение исполнителю</h2>
      <form className="office-form" onSubmit={onSubmit}>
        <label className="field">
          <span className="field__label">Исполнитель</span>
          <select className="input" value={assignee} onChange={(event) => setAssignee(event.target.value)}>
            {staff.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
        </label>
        <fieldset className="field">
          <legend className="field__label">Соисполнители</legend>
          {staff.filter((item) => item.id !== assignee).map((item) => (
            <label key={item.id} className="office-check">
              <input
                type="checkbox"
                checked={co.includes(item.id)}
                onChange={(event) => setCo((current) => (event.target.checked ? [...current, item.id] : current.filter((value) => value !== item.id)))}
              />
              {item.title}
            </label>
          ))}
        </fieldset>
        <label className="field">
          <span className="field__label">Поручение</span>
          <textarea className="input" value={task} onChange={(event) => setTask(event.target.value)} required />
        </label>
        <label className="field">
          <span className="field__label">Срок ответа</span>
          <input className="input" type="date" value={due} onChange={(event) => setDue(event.target.value)} required />
        </label>
        {initialDue && initialDue !== due && (
          <label className="field">
            <span className="field__label">Причина изменения срока</span>
            <input className="input" value={reason} onChange={(event) => setReason(event.target.value)} required />
          </label>
        )}
        <button className="btn btn--primary" type="submit">
          Назначить исполнителя
        </button>
      </form>
    </section>
  );
}

function DraftForm({ id, flow, initialText }: { id: string; flow: string; initialText: string }) {
  const { command } = useOffice();
  const [text, setText] = useState(initialText);
  const [files, setFiles] = useState<OfficeFile[]>([]);

  return (
    <section id="office-draft" className="office-box">
      <h2>Проект ответа для делопроизводителя</h2>
      <p>Один Word, комментарий, сохранение черновика или передача делопроизводителю.</p>
      <form
        className="office-form"
        onSubmit={(event) => {
          event.preventDefault();
          void command('saveDraft', { id, input: { text, files } }, 'Черновик сохранён');
        }}
      >
        <label className="field">
          <span className="field__label">Комментарий</span>
          <textarea className="input" value={text} onChange={(event) => setText(event.target.value)} />
        </label>
        <div className="field">
          <span className="field__label">Файл проекта</span>
          <input
            className="input"
            type="file"
            accept=".doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            onChange={(event) => {
              captureFiles(event.target.files, 'word')
                .then(setFiles)
                .catch((error: unknown) => window.alert(error instanceof Error ? error.message : 'Не удалось приложить файл'));
            }}
          />
          {files.length > 0 && <small className="text-muted">{files.map((file) => file.name).join(', ')}</small>}
        </div>
        <div className="office-form__actions">
          {flow === 'assigned' && (
            <button className="btn" type="button" onClick={() => void command('takeDocument', { id }, 'Обращение принято в работу')}>
              Принять в работу
            </button>
          )}
          <button className="btn" type="submit">
            Сохранить черновик
          </button>
          <button
            className="btn btn--primary"
            type="button"
            onClick={() => void command('submitProject', { id, draft: { text, files } }, 'Проект передан делопроизводителю')}
          >
            Передать делопроизводителю
          </button>
        </div>
      </form>
    </section>
  );
}

function ReturnForm({ id }: { id: string }) {
  const { command } = useOffice();
  const [note, setNote] = useState('');
  return (
    <form
      className="office-form"
      onSubmit={(event) => {
        event.preventDefault();
        void command('returnProject', { id, note }, 'Проект возвращён с замечанием');
      }}
    >
      <label className="field">
        <span className="field__label">Замечание исполнителю</span>
        <textarea className="input" value={note} onChange={(event) => setNote(event.target.value)} required />
      </label>
      <button className="btn" type="submit">
        Вернуть с замечанием
      </button>
    </form>
  );
}

function OutgoingForm({
  id,
  number,
  channel,
  address,
  signerId,
  letterhead,
  ready,
  initialBody,
}: {
  id: string;
  number: string;
  channel: string;
  address: string;
  signerId: string;
  letterhead: boolean;
  ready: boolean;
  initialBody: string;
}) {
  const { command, letterhead: buildLetterhead } = useOffice();
  const [replyChannel, setReplyChannel] = useState(channel);
  const [place, setPlace] = useState(address);
  const [signer, setSigner] = useState(signerId || 'director');
  const [body, setBody] = useState(initialBody);
  const [busy, setBusy] = useState(false);

  async function buildLetter() {
    setBusy(true);
    try {
      const fileId = await buildLetterhead(
        { id, outgoing: { replyChannel, address: place, signerId: signer }, body },
        'Word на бланке сформирован и скачан',
      );
      if (!fileId) return;
      const blob = await getBlob(fileId);
      if (!blob) throw new Error('Файл бланка не найден');
      downloadBlob(blob, letterFileName(number));
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Не удалось сформировать Word');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="office-outgoing" className="office-box">
      <h2>Оформление исходящего</h2>
      <p>Адресат и основание уже заполнены. Способ ответа можно сменить, подписант — одна из трёх должностей.</p>
      <form
        className="office-form"
        onSubmit={(event) => {
          event.preventDefault();
          void command('saveOutgoing', { id, input: { replyChannel, address: place, signerId: signer } }, 'Реквизиты исходящего сохранены');
        }}
      >
        <label className="field">
          <span className="field__label">Способ ответа</span>
          <select className="input" value={replyChannel} onChange={(event) => setReplyChannel(event.target.value)}>
            {REPLY_CHANNELS.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field__label">Адрес</span>
          <input className="input" value={place} onChange={(event) => setPlace(event.target.value)} />
        </label>
        <label className="field">
          <span className="field__label">Подписант</span>
          <select className="input" value={signer} onChange={(event) => setSigner(event.target.value)}>
            {SIGNERS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field__label">Текст ответа</span>
          <textarea className="input" value={body} onChange={(event) => setBody(event.target.value)} required />
        </label>
        <p className="text-muted">Используется бланк ООО «ЖилИнтерСфера». Номер и дата подставляются из исходящего. Подпись на бланк не наносится.</p>
        <div className="office-form__actions">
          <button className="btn" type="submit">
            Сохранить реквизиты
          </button>
          <button className="btn btn--primary" type="button" disabled={busy} onClick={() => buildLetter()}>
            Сформировать Word на бланке
          </button>
        </div>
        <input
          className="input"
          type="file"
          accept=".pdf,image/*"
          aria-label="Подписанный скан"
          onChange={(event) => {
            captureFiles(event.target.files, 'scan')
              .then((files) => {
                if (files.length) void command('attachScan', { id, files }, 'Подписанный скан приложен');
              })
              .catch((error: unknown) => window.alert(error instanceof Error ? error.message : 'Не удалось приложить файл'));
          }}
        />
        <small className="text-muted">{letterhead ? 'Бланк оформлен.' : 'Бланк ещё не оформлен.'} {ready ? 'Можно фиксировать отправку.' : ''}</small>
      </form>
    </section>
  );
}

function SendForm({ id, channel }: { id: string; channel: string }) {
  const { command } = useOffice();
  const [date, setDate] = useState(moscowToday());
  const [way, setWay] = useState(channel || 'Почта России');
  return (
    <section id="office-send" className="office-box">
      <h2>Отправка</h2>
      <form
        className="office-form"
        onSubmit={(event) => {
          event.preventDefault();
          void command('sendOutgoing', { id, input: { date, channel: way } }, way === 'Электронная почта' ? 'Ответ передан на официальную почту' : 'Отправка зафиксирована');
        }}
      >
        <label className="field">
          <span className="field__label">Дата отправки</span>
          <input className="input" type="date" value={date} onChange={(event) => setDate(event.target.value)} required />
        </label>
        <label className="field">
          <span className="field__label">Способ отправки</span>
          <select className="input" value={way} onChange={(event) => setWay(event.target.value)}>
            {REPLY_CHANNELS.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        <button className="btn btn--primary" type="submit">
          {way === 'Электронная почта' ? 'Отправить с официального адреса' : 'Зафиксировать отправку'}
        </button>
      </form>
    </section>
  );
}

function DeliveryForm({ id }: { id: string }) {
  const { command } = useOffice();
  const [note, setNote] = useState('');
  return (
    <section id="office-delivery" className="office-box">
      <h2>Результат доставки</h2>
      <form
        className="office-form"
        onSubmit={(event) => {
          event.preventDefault();
          const result = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'failed' ? 'failed' : 'delivered';
          void command('recordDelivery', { id, input: { result, note } }, result === 'delivered' ? 'Доставка подтверждена' : 'Недоставка записана');
        }}
      >
        <label className="field">
          <span className="field__label">Комментарий</span>
          <input className="input" value={note} onChange={(event) => setNote(event.target.value)} />
        </label>
        <div className="office-form__actions">
          <button className="btn btn--primary" type="submit" value="delivered">
            Доставлено
          </button>
          <button className="btn" type="submit" value="failed">
            Не доставлено
          </button>
        </div>
      </form>
    </section>
  );
}

function RetryForm({ id }: { id: string }) {
  const { command } = useOffice();
  const [reason, setReason] = useState('');
  return (
    <section id="office-retry" className="office-box">
      <h2>Повтор после недоставки</h2>
      <form
        className="office-form"
        onSubmit={(event) => {
          event.preventDefault();
          void command('retrySend', { id, reason }, 'Назначена повторная отправка');
        }}
      >
        <label className="field">
          <span className="field__label">Основание</span>
          <input className="input" value={reason} onChange={(event) => setReason(event.target.value)} required />
        </label>
        <button className="btn btn--primary" type="submit">
          Повторить отправку
        </button>
      </form>
    </section>
  );
}
