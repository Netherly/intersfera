import { ReactNode, createContext, useContext, useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { getApiError } from '@/lib/format';
import { User } from '@/types';
import { workplaceOf } from '@/lib/workplace';
import { fetchAccess } from './api';
import { AccessActor, AccessState } from './model';

const EMPTY: AccessState = {
  rev: 0,
  users: [],
  sessions: [],
  audit: [],
  emergency: null,
  emergencyHistory: [],
  positionHistory: [],
  positions: [],
  workplaces: [],
};

export function accessActor(user: User | null): AccessActor | 'staff' {
  if (!user) return 'staff';
  if (user.role === 'super_admin') return 'owner';
  if (workplaceOf(user) === 'director') return 'director';
  return 'staff';
}

interface Toast {
  text: string;
  tone: 'ok' | 'error';
}

interface AccessApi {
  state: AccessState;
  actor: AccessActor | 'staff';
  ready: boolean;
  toast: Toast | null;
  command: (request: () => Promise<AccessState>, ok: string) => Promise<boolean>;
  dismiss: () => void;
}

const AccessContext = createContext<AccessApi | null>(null);

export function AccessProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const actor = accessActor(user);
  const [state, setState] = useState<AccessState>(EMPTY);
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);

  useEffect(() => {
    localStorage.removeItem('intersfera-access-demo-1');
    let cancel = false;
    setReady(false);
    fetchAccess()
      .then((next) => {
        if (!cancel) setState(next);
      })
      .catch((error: { response?: { status?: number } }) => {
        if (cancel || error.response?.status === 403) return;
        setToast({ text: getApiError(error, 'Не удалось загрузить учётные записи'), tone: 'error' });
      })
      .finally(() => {
        if (!cancel) setReady(true);
      });
    return () => {
      cancel = true;
    };
  }, [user?.id]);

  async function command(request: () => Promise<AccessState>, ok: string): Promise<boolean> {
    try {
      setState(await request());
      setToast({ text: ok, tone: 'ok' });
      return true;
    } catch (error) {
      setToast({ text: getApiError(error, 'Не удалось сохранить'), tone: 'error' });
      return false;
    }
  }

  return (
    <AccessContext.Provider value={{ state, actor, ready, toast, command, dismiss: () => setToast(null) }}>
      {children}
      {toast && (
        <div className={toast.tone === 'error' ? 'office-toast office-toast--error' : 'office-toast'} role="status">
          <span>{toast.text}</span>
          <button type="button" onClick={() => setToast(null)} aria-label="Закрыть сообщение">
            ×
          </button>
        </div>
      )}
    </AccessContext.Provider>
  );
}

export function useAccess(): AccessApi {
  const value = useContext(AccessContext);
  if (!value) throw new Error('Доступ не подключён');
  return value;
}
