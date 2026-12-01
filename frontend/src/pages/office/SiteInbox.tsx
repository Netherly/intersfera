import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal } from '@/components/Modal';
import { SITE_FOLDER } from '@/office/model';
import { useOffice } from '@/office/store';
import { RegisterPreset } from './parts';

export function SiteInbox({ open, onClose, onRegister }: { open: boolean; onClose: () => void; onRegister: (preset: RegisterPreset) => void }) {
  const { state, actor, syncSite } = useOffice();
  const navigate = useNavigate();
  const clerk = actor === 'clerk';
  const [busy, setBusy] = useState(false);
  const [needsCheck, setNeedsCheck] = useState(false);

  async function receive(confirmReset = false) {
    setBusy(true);
    try {
      const result = await syncSite(confirmReset);
      setNeedsCheck(Boolean(result && result.held > 0));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} title="Обращения с сайта" onClose={onClose} width={720}>
      <p>
        <b>Источник: папка «{SITE_FOLDER}»</b>
      </p>
      <p className="text-muted">Читается только эта папка официальной почты. Повтор того же письма не создаёт второй черновик. Отправленные ответы сверяются с почтой, возврат письма возвращает карточку на контроль.</p>
      {clerk && (
        <div className="office-actions">
          <button className="btn btn--primary" type="button" disabled={busy} onClick={() => void receive(false)}>
            Получить письма
          </button>
          {needsCheck && (
            <button className="btn" type="button" disabled={busy} onClick={() => void receive(true)}>
              Сверить папку и записать новые
            </button>
          )}
        </div>
      )}
      <div className="office-site-list">
        {(state.siteDrafts ?? []).length === 0 && <p className="text-muted">Черновиков пока нет.</p>}
        {(state.siteDrafts ?? []).map((draft) => (
          <section key={draft.id} className="office-box">
            <h2>{draft.subject}</h2>
            <p>
              {draft.party} · {draft.email}
            </p>
            {draft.ownerObject && <p>{draft.ownerObject}</p>}
            <p>{draft.text}</p>
            {draft.files.length > 0 && <p className="text-muted">Вложения: {draft.files.map((file) => file.name).join(', ')}</p>}
            <span className={draft.status === 'registered' ? 'office-pill office-pill--green' : 'office-pill office-pill--amber'}>
              {draft.status === 'registered' ? 'Зарегистрировано' : 'Черновик входящего'}
            </span>
            <div className="office-actions">
              {draft.status === 'registered' ? (
                <button
                  className="btn"
                  type="button"
                  onClick={() => {
                    onClose();
                    navigate(`/appeals/${draft.mailId}`);
                  }}
                >
                  Открыть входящий
                </button>
              ) : (
                clerk && (
                  <button
                    className="btn btn--primary"
                    type="button"
                    onClick={() =>
                      onRegister({
                        siteDraftId: draft.id,
                        party: draft.party,
                        subject: draft.subject,
                        address: draft.email,
                        files: draft.files,
                        note: draft.text,
                      })
                    }
                  >
                    Проверить и зарегистрировать
                  </button>
                )
              )}
            </div>
          </section>
        ))}
      </div>
    </Modal>
  );
}
