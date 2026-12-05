import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { ToastContainer } from '@/components/common/ToastContainer';
import { useDashboardBootstrap } from '@/hooks/useDashboard';
import { useWebSocket } from '@/hooks/useWebSocket';
import { useAuthStore } from '@/store/authStore';
import { Topbar } from './Topbar';

export function AppLayout() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return <AuthenticatedAppShell />;
}

function AuthenticatedAppShell() {
  useWebSocket();
  useDashboardBootstrap();
  const location = useLocation();

  return (
    <div className="flex min-h-screen flex-col bg-tg-bg text-tg-text">
      <Topbar />

      <main className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col px-6 pt-5 pb-6">
        <div key={location.pathname} className="animate-tg-page-enter flex flex-1 flex-col">
          <Outlet />
        </div>
      </main>

      <ToastContainer />
    </div>
  );
}
