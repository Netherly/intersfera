import { Navigate, useParams } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { isModuleId, sectionTitle, workspacesFor } from '@/lib/menu';
import { workplaceOf } from '@/lib/workplace';

export function SectionPlace() {
  const { module, item } = useParams();
  const { user } = useAuth();
  if (!module || !item || !isModuleId(module)) return <Navigate to="/" replace />;
  if (!workspacesFor(user).some((entry) => entry.id === module)) return <Navigate to="/" replace />;
  if (module === 'platform' && item === 'stop') return <Navigate to="/platform/stop" replace />;
  if (module === 'platform' && (item === 'audit' || item === 'history')) return <Navigate to="/platform/audit" replace />;

  const title = sectionTitle(module, item, workplaceOf(user)) ?? 'Раздел';
  return (
    <div>
      <h1 className="page-title">{title}</h1>
      <div className="card">
        <p>Экран этого раздела ещё не перенесён из демо.</p>
      </div>
    </div>
  );
}
