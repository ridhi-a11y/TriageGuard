import { useCallback, useEffect, useMemo } from 'react';
import { useDashboardStore } from '@/store/dashboardStore';
import { useDeviceStore } from '@/store/deviceStore';
import { useIncidentStore } from '@/store/incidentStore';
import { useSystemStore } from '@/store/systemStore';

export function useDashboardBootstrap(): {
  refreshAll: () => Promise<void>;
  loading: boolean;
} {
  const initialized = useDashboardStore((s) => s.initialized);
  const setInitialized = useDashboardStore((s) => s.setInitialized);
  const fetchDevices = useDeviceStore((s) => s.fetchDevices);
  const fetchIncidents = useIncidentStore((s) => s.fetchIncidents);
  const loadSafetyAndAudit = useSystemStore((s) => s.loadSafetyAndAudit);
  const devicesLoading = useDeviceStore((s) => s.loading);
  const incidentsLoading = useIncidentStore((s) => s.loading);

  const refreshAll = useCallback(async () => {
    await Promise.all([fetchDevices(), fetchIncidents(), loadSafetyAndAudit()]);
    setInitialized(true);
  }, [fetchDevices, fetchIncidents, loadSafetyAndAudit, setInitialized]);

  useEffect(() => {
    if (!initialized) {
      void refreshAll();
    }
  }, [initialized, refreshAll]);

  return {
    refreshAll,
    loading: devicesLoading || incidentsLoading,
  };
}

export function useDashboardMetrics() {
  const devices = useDeviceStore((s) => s.devices);
  const incidents = useIncidentStore((s) => s.incidents);
  const circuitBreaker = useSystemStore((s) => s.circuitBreaker);

  return useMemo(() => {
    const totalDevices = devices.length;
    const activeIncidentsList = incidents.filter((inc) => inc.status !== 'resolved');
    const activeIncidents = activeIncidentsList.length;
    const criticalThreats = activeIncidentsList.filter((inc) => inc.severity === 'critical').length;
    const devicesUnderContainment = devices.filter(
      (d) =>
        d.status === 'contained' ||
        d.status === 'isolated' ||
        (d.networkState.activeContainment !== null && d.networkState.activeContainment !== 'L0'),
    ).length;

    const onlineCount = devices.filter((d) => d.status === 'online').length;
    const underReviewCount = devices.filter(
      (d) => d.status === 'under_review' || d.status === 'contained',
    ).length;
    const offlineCount = devices.filter((d) => d.status === 'offline' || d.status === 'isolated').length;

    const healthPenalty =
      criticalThreats * 0.5 +
      (circuitBreaker.status === 'tripped' ? 4 : 0) +
      Math.max(0, offlineCount - 3) * 1.5;
    const systemHealth = Math.max(72, Math.min(100, Math.round(100 - healthPenalty)));

    const topThreats = [...devices]
      .filter((d) => d.riskScore > 0)
      .sort((a, b) => b.riskScore - a.riskScore)
      .slice(0, 6);

    return {
      totalDevices,
      activeIncidents,
      criticalThreats,
      devicesUnderContainment,
      systemHealth,
      onlineCount,
      underReviewCount,
      offlineCount,
      topThreats,
    };
  }, [circuitBreaker.status, devices, incidents]);
}
