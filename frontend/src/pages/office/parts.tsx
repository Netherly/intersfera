import { FormEvent, ReactNode, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal } from '@/components/Modal';
import {
  DOCUMENT_KINDS,
  OfficeDoc,
  OfficeFile,
  OfficeState,
  REPLY_CHANNELS,
  fileKind,
  personTitle,
  signerTitle,
} from '@/office/model';
import { blobFor, downloadBlob, putBlob } from '@/office/files';
import { rowDeadline } from '@/office/queue';
import { useOffice } from '@/office/store';

export function DeskIcon({ d }: { d: string }) {
  return (
    <svg className="desk-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export const DESK_ICONS = {
  doc: 'M14 2H5v20h14V7zM14 2v6h5M8 12h8M8 16h8',
  clock: 'M12 8v4l3 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  check: 'm5 12 4 4L19 6',
  plus: 'M12 5v14M5 12h14',
  search: 'M15.5 14.5 21 20M10 17a7 7 0 1 1 0-14 7 7 0 0 1 0 14',
};

export function SearchField({
  label,
  placeholder,
  value,
  onChange,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="desk-search">
      <DeskIcon d={DESK_ICONS.search} />
      <input className="input" type="search" aria-label={label} placeholder={placeholder} value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

export function flowTone(flow: OfficeDoc['flow']): 'green' | 'blue' | 'amber' | 'red' {
  if (flow === 'deliveryFailed') return 'red';
  if (flow === 'review' || flow === 'revision') return 'amber';
  if (flow === 'sent' || flow === 'closed') return 'green';
  return 'blue';
}

export function StatusPill({ flow, children }: { flow: OfficeDoc['flow']; children: ReactNode }) {
  return <span className={`office-pill office-pill--${flowTone(flow)}`}>{children}</span>;
}

export function RequestPill({ status }: { status: string }) {
  const tone = status === 'Ответ принят' ? 'green' : status === 'Ожидает ответа' ? 'blue' : 'amber';
  return <span className={`office-pill office-pill--${tone}`}>{status}</span>;
}

export async function captureFiles(list: FileList | null, allowed: 'any' | 'scan' | 'word'): Promise<OfficeFile[]> {
  const files = filesFromList(list, allowed);
  const sources = [...(list ?? [])];
  await Promise.all(files.map((file, index) => putBlob(file.id, sources[index], file.name)));
  return files;
}

export function FileDownload({ file }: { file: { id: string; name: string; kind: string } }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      className="btn"
      type="button"
      disabled={busy}
      onClick={() => {
        setBusy(true);
        blobFor(file)
          .then((blob) => downloadBlob(blob, file.name))
          .catch((error: unknown) => window.alert(error instanceof Error ? error.message : 'Не удалось скачать файл'))
          .finally(() => setBusy(false));
      }}
    >
      Скачать
    </button>
  );
}

export function filesFromList(list: FileList | null, allowed: 'any' | 'scan' | 'word'): OfficeFile[] {
  return [...(list ?? [])].map((file, index) => ({
    id: `file-${Date.now().toString(36)}-${index}-${Math.random().toString(36).slice(2, 8)}`,
    name: file.name,
    size: file.size,
    kind: allowed === 'scan' ? 'scan' : allowed === 'word' ? 'word' : fileKind(file.name),
  }));
}

export function PageIntro({ eyebrow, title, note, children }: { eyebrow: string; title: string; note: string; children?: ReactNode }) {
  return (
    <div className="page-header desk-head">
      <div>
        <div className="page-eyebrow">{eyebrow}</div>
        <h1 className="page-title">{title}</h1>
        <p>{note}</p>
      </div>
      {children}
    </div>
  );
}

export function DocumentTable({ docs, today, state }: { docs: OfficeDoc[]; today: string; state: OfficeState }) {
  const navigate = useNavigate();
  const { staff } = useOffice();
  return (
    <div className="table-scroll">
      <table className="table">
        <thead>
          <tr>
            <th>Документ / обращение</th>
            <th>Участник / исполнитель</th>
            <th>Срок и контроль</th>
            <th>Состояние</th>
          </tr>
        </thead>
        <tbody>
          {docs.map((doc) => {
            const late = doc.due && doc.due < today && !['sent', 'closed'].includes(doc.flow);
            return (
              <tr key={doc.id} className="row-link" onClick={() => navigate(`/appeals/${doc.id}`)}>
                <td>
                  <b>{doc.number}</b>
                  <div>{doc.subject}</div>
                  <small className="text-muted">
                    {doc.documentKind ? `Вид: ${doc.documentKind} · ` : ''}
                    {doc.date.split('-').reverse().join('.')} · файлов: {doc.files.length}
                  </small>
                </td>
                <td>
                  {doc.party}
                  <small className="text-muted" style={{ display: 'block' }}>
                    {doc.assignee ? personTitle(doc.assignee, staff) : doc.direction === 'incoming' ? 'Исполнитель не назначен' : signerTitle(doc.signerId) || '—'}
                  </small>
                </td>
                <td className={late ? 'status-error' : undefined}>{rowDeadline(state, doc, today)}</td>
                <td>
                  <StatusPill flow={doc.flow}>{doc.status}</StatusPill>
                </td>
              </tr>
            );
          })}
          {docs.length === 0 && (
            <tr>
              <td colSpan={4}>
                <div className="desk-empty">По выбранным условиям документов нет.</div>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export interface RegisterPreset {
  siteDraftId: string;
  party: string;
  subject: string;
  address: string;
  files: OfficeFile[];
  note: string;
}

export function RegisterDialog({ open, onClose, preset }: { open: boolean; onClose: () => void; preset?: RegisterPreset | null }) {
  const { state, command } = useOffice();
  const navigate = useNavigate();
  const clientKey = useRef('');
  const [direction, setDirection] = useState<'incoming' | 'outgoing'>('incoming');
  const [date, setDate] = useState(() => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Moscow' }).format(new Date()));
  const [correspondentId, setCorrespondentId] = useState('gji');
  const [party, setParty] = useState('ГЖИ');
  const [documentKind, setDocumentKind] = useState('Запрос');
  const [subject, setSubject] = useState('');
  const [externalNumber, setExternalNumber] = useState('');
  const [externalDate, setExternalDate] = useState('');
  const [requiresAnswer, setRequiresAnswer] = useState(true);
  const [due, setDue] = useState('');
  const [replyChannel, setReplyChannel] = useState('Почта России');
  const [address, setAddress] = useState('');
  const [files, setFiles] = useState<OfficeFile[]>([]);
  const [remember, setRemember] = useState(false);

  useEffect(() => {
    if (open) clientKey.current = `reg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    if (!open || !preset) return;
    setDirection('incoming');
    setCorrespondentId('owners');
    setParty(preset.party);
    setDocumentKind('Заявление');
    setSubject(preset.subject);
    setRequiresAnswer(true);
    setReplyChannel('Электронная почта');
    setAddress(preset.address);
    setFiles(preset.files);
  }, [open, preset]);

  function chooseCorrespondent(id: string) {
    setCorrespondentId(id);
    const row = state.correspondents.find((item) => item.id === id);
    if (row && id !== 'owners') setParty(row.name);
    if (row?.postal) setAddress(row.postal);
    if (row?.preferredChannel) setReplyChannel(row.preferredChannel);
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const input = {
      direction,
      date,
      correspondentId,
      party,
      documentKind,
      subject,
      externalNumber,
      externalDate,
      requiresAnswer,
      due,
      replyChannel,
      address,
      files,
      rememberCorrespondent: remember,
      clientKey: clientKey.current,
    };
    const createdId = await command(preset ? 'registerFromSite' : 'registerDocument', { draftId: preset?.siteDraftId, input }, 'Документ зарегистрирован');
    if (createdId && createdId !== 'ok') {
      onClose();
      navigate(`/appeals/${createdId}`);
    }
  }

  return (
    <Modal open={open} title="Зарегистрировать документ" onClose={onClose} width={720}>
      <form className="office-form" onSubmit={onSubmit}>
        {preset && <p className="desk-fence">Письмо из папки «Обращения с сайта». {preset.note}</p>}
        <label className="field">
          <span className="field__label">Направление</span>
          <select className="input" value={direction} onChange={(event) => setDirection(event.target.value as 'incoming' | 'outgoing')}>
            <option value="incoming">Входящий</option>
            <option value="outgoing">Исходящий</option>
          </select>
        </label>
        <label className="field">
          <span className="field__label">Дата регистрации</span>
          <input className="input" type="date" value={date} onChange={(event) => setDate(event.target.value)} required />
        </label>
        <label className="field">
          <span className="field__label">Корреспондент</span>
          <select className="input" value={correspondentId} onChange={(event) => chooseCorrespondent(event.target.value)}>
            {state.correspondents.map((item) => (
              <option key={item.id} value={item.id}>
                {item.group} · {item.name}
              </option>
            ))}
            <option value="other">Другой корреспондент</option>
          </select>
        </label>
        <label className="field">
          <span className="field__label">{correspondentId === 'owners' ? 'ФИО собственника или заявителя' : 'Точное наименование'}</span>
          <input className="input" value={party} onChange={(event) => setParty(event.target.value)} required />
        </label>
        <label className="field">
          <span className="field__label">Вид документа</span>
          <select className="input" value={documentKind} onChange={(event) => setDocumentKind(event.target.value)}>
            {DOCUMENT_KINDS.map((kind) => (
              <option key={kind}>{kind}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field__label">Тема</span>
          <input className="input" value={subject} onChange={(event) => setSubject(event.target.value)} required />
        </label>
        <label className="field">
          <span className="field__label">Номер корреспондента</span>
          <input className="input" value={externalNumber} onChange={(event) => setExternalNumber(event.target.value)} />
        </label>
        <label className="field">
          <span className="field__label">Дата корреспондента</span>
          <input className="input" type="date" value={externalDate} onChange={(event) => setExternalDate(event.target.value)} />
        </label>
        {direction === 'incoming' && (
          <>
            <label className="office-check">
              <input type="checkbox" checked={requiresAnswer} onChange={(event) => setRequiresAnswer(event.target.checked)} />
              Нужен ответ
            </label>
            {requiresAnswer && (
              <label className="field">
                <span className="field__label">Срок ответа</span>
                <input className="input" type="date" value={due} onChange={(event) => setDue(event.target.value)} required />
              </label>
            )}
          </>
        )}
        <label className="field">
          <span className="field__label">Способ ответа</span>
          <select className="input" value={replyChannel} onChange={(event) => setReplyChannel(event.target.value)}>
            {REPLY_CHANNELS.map((channel) => (
              <option key={channel}>{channel}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field__label">Адрес ответа</span>
          <input className="input" value={address} onChange={(event) => setAddress(event.target.value)} />
        </label>
        <div className="field">
          <span className="field__label">Скан или файл</span>
          <input
            className="input"
            type="file"
            onChange={(event) => {
              captureFiles(event.target.files, 'any')
                .then(setFiles)
                .catch((error: unknown) => window.alert(error instanceof Error ? error.message : 'Не удалось приложить файл'));
            }}
          />
          {files.length > 0 && <small className="text-muted">{files.map((file) => file.name).join(', ')}</small>}
        </div>
        {correspondentId === 'other' && (
          <label className="office-check">
            <input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} />
            Запомнить корреспондента
          </label>
        )}
        <div className="office-form__actions">
          <button className="btn" type="button" onClick={onClose}>
            Отмена
          </button>
          <button className="btn btn--primary" type="submit">
            Зарегистрировать
          </button>
        </div>
      </form>
    </Modal>
  );
}
