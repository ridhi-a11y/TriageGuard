import { Navigate, createBrowserRouter } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { AuditLogsPage } from '@/features/audit/AuditLogsPage';
import { LoginPage } from '@/features/auth/LoginPage';
import { ThreatDetectionPage } from '@/features/detection/ThreatDetectionPage';
import { DeviceDetailsPage } from '@/features/devices/DeviceDetailsPage';
import { DeviceInventoryPage } from '@/features/devices/DeviceInventoryPage';
import { IncidentInvestigationPage } from '@/features/incidents/IncidentInvestigationPage';
import { IncidentQueuePage } from '@/features/incidents/IncidentQueuePage';
import { LandingPage } from '@/features/landing/LandingPage';
import { NetworkMonitorPage } from '@/features/network/NetworkMonitorPage';
import { OverviewPage } from '@/features/overview/OverviewPage';
import { PlaybookCentrePage } from '@/features/playbooks/PlaybookCentrePage';
import { SafetyCentrePage } from '@/features/safety/SafetyCentrePage';
import { SettingsPage } from '@/features/settings/SettingsPage';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <LandingPage />,
  },
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    path: '/app',
    element: <AppLayout />,
    children: [
      { index: true, element: <OverviewPage /> },
      { path: 'devices', element: <DeviceInventoryPage /> },
      { path: 'devices/:id', element: <DeviceDetailsPage /> },
      { path: 'incidents', element: <IncidentQueuePage /> },
      { path: 'incidents/:id', element: <IncidentInvestigationPage /> },
      { path: 'detection', element: <ThreatDetectionPage /> },
      { path: 'playbooks', element: <PlaybookCentrePage /> },
      { path: 'network', element: <NetworkMonitorPage /> },
      { path: 'audit', element: <AuditLogsPage /> },
      { path: 'safety', element: <SafetyCentrePage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: '*', element: <Navigate to="/app" replace /> },
    ],
  },
  {
    path: '*',
    element: <Navigate to="/" replace />,
  },
]);
