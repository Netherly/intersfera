import { AccessAccount, AccessState, statusText } from '@/access/model';

export function StatusPill({ state, user }: { state: AccessState; user: AccessAccount }) {
  const text = statusText(state, user);
  const tone =
    text === 'Временно приостановлен' || user.status === 'blocked' || user.status === 'dismissed'
      ? 'office-pill office-pill--red'
      : user.status === 'pending'
        ? 'office-pill office-pill--amber'
        : user.status === 'rejected'
          ? 'office-pill office-pill--gray'
          : 'office-pill';
  return <span className={tone}>{text}</span>;
}

export function AccessNote({ children }: { children: string }) {
  return <div className="office-box">{children}</div>;
}
