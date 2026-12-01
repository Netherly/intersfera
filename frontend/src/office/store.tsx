import { ReactNode, createContext, useContext, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { getApiError } from '@/lib/format';
import { workplaceOf } from '@/lib/workplace';
import { ActorId, OfficeState } from './model';

const EMPTY: OfficeState = { docs: [], correspondents: [], requests: [], siteDrafts: [] };

function actorOf(place: string): ActorId {
  if (place === 'director') return 'director';
  if (place === 'clerk') return 'clerk';
  if (place === 'executor') return 'executor';
  return 'lawyer';
}

interface Toast {
  text: string;
  tone: 'ok' | 'error';
}

export interface OfficeStaff {
  id: string;
  title: string;
}

interface OfficeView {
  rev: number;
  state: OfficeState;
  staff: OfficeStaff[];
  actor: ActorId;
}

interface OfficeApi {
  state: OfficeState;
  actor: ActorId;
  staff: OfficeStaff[];
  staffId: string;
  ready: boolean;
  toast: Toast | null;
  command: (op: string, args: Record<string, unknown>, ok: string) => Promise<string | null>;
  letterhead: (args: Record<string, unknown>, ok: string) => Promise<string | null>;
  syncSite: (confirmReset?: boolean) => Promise<{ held: number } | null>;
  dismiss: () => void;
}

const OfficeContext = createContext<OfficeApi | null>(null);

export function OfficeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [view, setView] = useState<OfficeView>({ rev: 0, state: EMPTY, staff: [], actor: actorOf(workplaceOf(user)) });
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const rev = useRef(0);

  useEffect(() => {
    localStorage.removeItem('intersfera-office-demo-1');
  }, []);

  useEffect(() => {
    if (!user) return;
    let live = true;
    setReady(false);
    api
      .get<OfficeView>('/office')
      .then((response) => {
        if (!live) return;
        rev.current = response.data.rev;
        setView(response.data);
        setReady(true);
      })
      .catch((error: unknown) => {
        if (!live) return;
        setReady(true);
        setToast({ text: getApiError(error, 'Журнал не загрузился'), tone: 'error' });
      });
    return () => {
      live = false;
    };
  }, [user?.id]);

  async function command(op: string, args: Record<string, unknown>, ok: string): Promise<string | null> {
    try {
      const response = await api.post<OfficeView & { id: string }>('/office/commands', { rev: rev.current, op, args });
      rev.current = response.data.rev;
      setView(response.data);
      setToast({ text: ok, tone: 'ok' });
      return response.data.id || 'ok';
    } catch (error) {
      const status = typeof error === 'object' && error && 'response' in error ? (error as { response?: { status?: number } }).response?.status : 0;
      if (status === 409) {
        const fresh = await api.get<OfficeView>('/office').catch(() => null);
        if (fresh) {
          rev.current = fresh.data.rev;
          setView(fresh.data);
        }
      }
      setToast({ text: getApiError(error, 'Не удалось сохранить'), tone: 'error' });
      return null;
    }
  }

  async function letterhead(args: Record<string, unknown>, ok: string): Promise<string | null> {
    try {
      const response = await api.post<OfficeView & { id: string; fileId?: string }>('/office/commands', { rev: rev.current, op: 'applyLetterhead', args });
      rev.current = response.data.rev;
      setView(response.data);
      setToast({ text: ok, tone: 'ok' });
      return response.data.fileId || null;
    } catch (error) {
      setToast({ text: getApiError(error, 'Не удалось оформить бланк'), tone: 'error' });
      return null;
    }
  }

  async function syncSite(confirmReset = false): Promise<{ held: number } | null> {
    try {
      const response = await api.post<OfficeView & { notice?: string; held?: number }>('/office/site', { confirmReset });
      rev.current = response.data.rev;
      setView(response.data);
      const held = response.data.held ?? 0;
      setToast({ text: response.data.notice || 'Папка «Обращения с сайта» проверена', tone: held ? 'error' : 'ok' });
      return { held };
    } catch (error) {
      setToast({ text: getApiError(error, 'Не удалось получить письма'), tone: 'error' });
      return null;
    }
  }

  return (
    <OfficeContext.Provider
      value={{
        state: view.state,
        actor: view.actor,
        staff: view.staff,
        staffId: user ? String(user.id) : '',
        ready,
        toast,
        command,
        letterhead,
        syncSite,
        dismiss: () => setToast(null),
      }}
    >
      {children}
      {toast && (
        <div className={toast.tone === 'error' ? 'office-toast office-toast--error' : 'office-toast'} role="status">
          <span>{toast.text}</span>
          <button type="button" onClick={() => setToast(null)} aria-label="Закрыть сообщение">
            ×
          </button>
        </div>
      )}
    </OfficeContext.Provider>
  );
}

export function useOffice(): OfficeApi {
  const value = useContext(OfficeContext);
  if (!value) throw new Error('Делопроизводство не подключено');
  return value;
}
