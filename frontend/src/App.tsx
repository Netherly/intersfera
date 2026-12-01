import { Navigate, Route, Routes, useParams } from 'react-router-dom';
import { Layout } from '@/components/Layout';
import { ProtectedRoute, RequireDepartment, RequireSuperAdmin, RequireWorkplace } from '@/components/ProtectedRoute';
import { useAuth } from '@/lib/auth';
import { homeTo, workspacesFor } from '@/lib/menu';
import { AccessProvider } from '@/access/store';
import { OfficeProvider } from '@/office/store';
import { AccessAccount } from '@/pages/access/Account';
import { AccessAudit } from '@/pages/access/Audit';
import { AccessSecurity } from '@/pages/access/Security';
import { AccessStaff } from '@/pages/access/Staff';
import { AccessStop } from '@/pages/access/Stop';
import { workplaceOf } from '@/lib/workplace';
import { Access } from '@/pages/Access';
import { Categories } from '@/pages/Categories';
import { OfficeCorrespondents } from '@/pages/office/Correspondents';
import { OfficeDesk } from '@/pages/office/Desk';
import { OfficeDocument } from '@/pages/office/DocumentPage';
import { OfficeJournal } from '@/pages/office/Journal';
import { OfficeOverview } from '@/pages/office/Overview';
import { OfficeRequests } from '@/pages/office/Requests';
import { DepartmentPlace } from '@/pages/DepartmentPlace';
import { History } from '@/pages/History';
import { Login } from '@/pages/Login';
import { Mail } from '@/pages/Mail';
import { Materials } from '@/pages/Materials';
import { SectionPlace } from '@/pages/SectionPlace';
import { PlatformDesk, TaskQueue } from '@/pages/ShellPlaces';
import { Users } from '@/pages/Users';

function DepartmentRoute() {
  const { id } = useParams();
  const { hasDepartment } = useAuth();
  if (!id || !hasDepartment(id)) return <Navigate to="/" replace />;
  return <DepartmentPlace />;
}

function HomeRedirect() {
  const { user } = useAuth();
  const place = workplaceOf(user);
  if (place === 'director') return <Navigate to="/platform" replace />;
  if (place === 'executor') return <Navigate to="/tasks" replace />;
  if (place === 'clerk') return <Navigate to="/stats" replace />;
  const module = workspacesFor(user)[0];
  if (module) return <Navigate to={homeTo(module.id, place)} replace />;
  return <Navigate to="/tasks" replace />;
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        element={
          <ProtectedRoute>
            <OfficeProvider>
              <AccessProvider>
                <Layout />
              </AccessProvider>
            </OfficeProvider>
          </ProtectedRoute>
        }
      >
        <Route index element={<HomeRedirect />} />
        <Route path="tasks" element={<TaskQueue />} />
        <Route
          path="platform"
          element={
            <RequireWorkplace allow={['director']}>
              <PlatformDesk />
            </RequireWorkplace>
          }
        />
        <Route
          path="stats"
          element={
            <RequireWorkplace allow={['director', 'clerk']}>
              <OfficeDesk />
            </RequireWorkplace>
          }
        />
        <Route
          path="appeals"
          element={
            <RequireDepartment id="appeals">
              <OfficeJournal />
            </RequireDepartment>
          }
        />
        <Route path="outgoing" element={<Navigate to="/appeals?direction=outgoing" replace />} />
        <Route path="outgoing/new" element={<Navigate to="/mail?tab=new" replace />} />
        <Route
          path="control"
          element={
            <RequireWorkplace allow={['director', 'clerk']}>
              <RequireDepartment id="appeals">
                <OfficeJournal />
              </RequireDepartment>
            </RequireWorkplace>
          }
        />
        <Route
          path="requests"
          element={
            <RequireDepartment id="appeals">
              <OfficeRequests />
            </RequireDepartment>
          }
        />
        <Route
          path="overview"
          element={
            <RequireWorkplace allow={['director']}>
              <RequireDepartment id="appeals">
                <OfficeOverview />
              </RequireDepartment>
            </RequireWorkplace>
          }
        />
        <Route
          path="correspondents"
          element={
            <RequireWorkplace allow={['director', 'clerk']}>
              <RequireDepartment id="appeals">
                <OfficeCorrespondents />
              </RequireDepartment>
            </RequireWorkplace>
          }
        />
        <Route
          path="mail"
          element={
            <RequireWorkplace allow={['director', 'clerk']}>
              <RequireDepartment id="appeals">
                <Mail />
              </RequireDepartment>
            </RequireWorkplace>
          }
        />
        <Route
          path="appeals/:id"
          element={
            <RequireDepartment id="appeals">
              <OfficeDocument />
            </RequireDepartment>
          }
        />
        <Route
          path="materials"
          element={
            <RequireWorkplace allow={['director', 'clerk']}>
              <RequireDepartment id="appeals">
                <Materials />
              </RequireDepartment>
            </RequireWorkplace>
          }
        />
        <Route path="department/:id" element={<DepartmentRoute />} />
        <Route
          path="platform/stop"
          element={
            <RequireSuperAdmin>
              <AccessStop />
            </RequireSuperAdmin>
          }
        />
        <Route
          path="platform/staff"
          element={
            <RequireWorkplace allow={['director']}>
              <AccessStaff />
            </RequireWorkplace>
          }
        />
        <Route
          path="platform/staff/:id"
          element={
            <RequireWorkplace allow={['director']}>
              <AccessAccount />
            </RequireWorkplace>
          }
        />
        <Route
          path="platform/security"
          element={
            <RequireWorkplace allow={['director']}>
              <AccessSecurity />
            </RequireWorkplace>
          }
        />
        <Route
          path="platform/audit"
          element={
            <RequireSuperAdmin>
              <AccessAudit />
            </RequireSuperAdmin>
          }
        />
        <Route path="section/:module/:item" element={<SectionPlace />} />
        <Route
          path="history"
          element={
            <RequireWorkplace allow={['director', 'clerk']}>
              <RequireDepartment id="appeals">
                <History />
              </RequireDepartment>
            </RequireWorkplace>
          }
        />
        <Route
          path="categories"
          element={
            <RequireSuperAdmin>
              <Categories />
            </RequireSuperAdmin>
          }
        />
        <Route
          path="users"
          element={
            <RequireSuperAdmin>
              <Users />
            </RequireSuperAdmin>
          }
        />
        <Route
          path="access"
          element={
            <RequireSuperAdmin>
              <Access />
            </RequireSuperAdmin>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
