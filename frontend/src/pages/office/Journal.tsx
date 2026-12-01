import { useMemo, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { moscowToday, personTitle } from '@/office/model';
import { journalDocs } from '@/office/queue';
import { useOffice } from '@/office/store';
import { DESK_ICONS, DeskIcon, DocumentTable, PageIntro, RegisterDialog, SearchField } from './parts';

export function OfficeJournal() {
  const { state, actor, staff } = useOffice();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const today = moscowToday();
  const mode = pathname.startsWith('/control')
    ? 'control'
    : actor === 'executor' || params.get('scope') === 'mine'
      ? 'mine'
      : params.get('direction') === 'outgoing'
        ? 'outgoing'
        : 'incoming';
  const [query, setQuery] = useState('');
  const [registerOpen, setRegisterOpen] = useState(false);
  const title =
    mode === 'mine' ? 'Мои обращения' : mode === 'outgoing' ? 'Исходящие документы' : mode === 'control' ? 'Контроль документов' : 'Входящие документы';
  const note =
    mode === 'mine'
      ? 'Обращения, назначенные вам, и проект ответа в карточке'
      : mode === 'control'
        ? 'Просроченные, без срока, без исполнителя и ожидающие оформления или отправки'
        : 'Документы, сроки и результаты — в едином журнале';
  const rows = useMemo(() => {
    const base = journalDocs(state.docs, mode === 'mine' ? 'incoming' : mode, today);
    const needle = query.trim().toLowerCase();
    return base.filter((doc) => !needle || `${doc.number} ${doc.party} ${doc.subject} ${personTitle(doc.assignee, staff)}`.toLowerCase().includes(needle));
  }, [mode, query, staff, state.docs, today]);

  return (
    <div>
      <PageIntro eyebrow="Делопроизводство" title={title} note={note}>
        {actor === 'clerk' && mode !== 'mine' && (
          <button className="btn btn--primary" type="button" onClick={() => setRegisterOpen(true)}>
            <DeskIcon d={DESK_ICONS.plus} />
            Зарегистрировать документ
          </button>
        )}
      </PageIntro>
      <section className="card desk-panel">
        <div className="desk-toolbar">
          <SearchField label="Поиск документов" placeholder="Номер, тема, заявитель или исполнитель" value={query} onChange={setQuery} />
        </div>
        <DocumentTable docs={rows} today={today} state={state} />
        <div className="desk-foot">
          Показано {rows.length}
          {mode === 'mine' ? ' · только назначенные вам обращения' : ''}
        </div>
      </section>
      <RegisterDialog open={registerOpen} onClose={() => setRegisterOpen(false)} />
    </div>
  );
}
