import { Outlet, useLocation } from 'react-router-dom';
import { ToastContainer } from '@/components/common/ToastContainer';
import { useDashboardBootstrap } from '@/hooks/useDashboard';
import { useWebSocket } from '@/hooks/useWebSocket';
import { Topbar } from './Topbar';

export function AppLayout() {
  useWebSocket();
  useDashboardBootstrap();
  const location = useLocation();

  return (
    <div className="min-h-screen bg-tg-bg text-tg-text">
      <Topbar />

      <main className="mx-auto w-full max-w-[1440px] px-4 pt-6 pb-12 sm:px-7 sm:pt-8">
        <div key={location.pathname} className="animate-tg-page-enter">
          <Outlet />
        </div>
      </main>

      <ToastContainer />
    </div>
  );
}
