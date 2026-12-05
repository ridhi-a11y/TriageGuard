import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Cpu,
  FlaskConical,
  Network,
  RotateCcw,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { TrafficChart } from '@/components/charts/TrafficChart';
import { AttackScenarioModal } from '@/components/common/AttackScenarioModal';
import { ConfirmationDialog } from '@/components/common/ConfirmationDialog';
import { CountUp } from '@/components/common/CountUp';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingState } from '@/components/common/LoadingState';
import { StatusBadge } from '@/components/common/StatusBadge';
import { PageHeader } from '@/components/layout/PageHeader';
import { useDashboardBootstrap, useDashboardMetrics } from '@/hooks/useDashboard';
import { useSimulation } from '@/hooks/useSimulation';
import { useDashboardStore } from '@/store/dashboardStore';
import { useDeviceStore } from '@/store/deviceStore';
import { useIncidentStore } from '@/store/incidentStore';
import { useSystemStore } from '@/store/systemStore';
import type { TrafficPoint } from '@/types/event';
import { APP_CONFIG, CONTAINMENT_LADDER } from '@/utils/constants';
import { cn, formatRelativeTime } from '@/utils/formatters';
import { evaluateContainmentSafety } from '@/utils/riskCalculator';

const CLINICAL_INSTRUMENT_TYPES = new Set([
  'MRI Scanner',
  'Infusion Pump',
  'Patient Monitor',
  'Ventilator',
  'CT Scanner',
  'Lab Analyzer',
]);

function MiniSparkline({ color, points }: { color: string; points: number[] }) {
  const max = Math.max(...points, 1);
  const min = Math.min(...points, 0);
  const span = Math.max(1, max - min);
  const coords = points
    .map((p, idx) => {
      const x = (idx / Math.max(1, points.length - 1)) * 64;
      const y = 18 - ((p - min) / span) * 14;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg viewBox="0 0 64 20" className="h-5 w-16 shrink-0" aria-hidden="true">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={coords}
      />
    </svg>
  );
}

export function OverviewPage() {
  const { loading } = useDashboardBootstrap();
  const metrics = useDashboardMetrics();
  const { executeContainment, runAttackScenario, resetAllSimulation } = useSimulation();

  const devices = useDeviceStore((s) => s.devices);
  const incidents = useIncidentStore((s) => s.incidents);
  const events = useDashboardStore((s) => s.events);
  const setTrafficRange = useDashboardStore((s) => s.setTrafficRange);
  const trafficSeries = useDashboardStore((s) => s.trafficSeries);
  const activeScenario = useDashboardStore((s) => s.activeScenario);
  const suspiciousDestinations = useDashboardStore((s) => s.suspiciousDestinations);

  const selectedHospital = useSystemStore((s) => s.selectedHospital);
  const environmentMode = useSystemStore((s) => s.environmentMode);
  const safetyControls = useSystemStore((s) => s.safetyControls);
  const circuitBreaker = useSystemStore((s) => s.circuitBreaker);

  const [activityRange, setActivityRange] = useState<'1h' | '24h' | '7d'>('1h');
  const [scenarioModalOpen, setScenarioModalOpen] = useState(false);
  const [confirmExecuteOpen, setConfirmExecuteOpen] = useState(false);

  const handleRangeChange = (range: '1h' | '24h' | '7d') => {
    setActivityRange(range);
    if (range === '1h') setTrafficRange('1H');
    else setTrafficRange('24H');
  };

  const chartSeries: TrafficPoint[] = useMemo(() => {
    if (activityRange !== '7d') return trafficSeries;
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    return days.map((day, idx) => {
      const src = trafficSeries[idx % Math.max(1, trafficSeries.length)];
      return {
        time: day,
        currentEventsPerMin: Math.round((src?.currentEventsPerMin ?? 62) * (0.9 + (idx % 3) * 0.12)),
        previousEventsPerMin: Math.round((src?.previousEventsPerMin ?? 42) * 0.95),
        inboundMbps: src?.inboundMbps ?? 52,
        outboundMbps: src?.outboundMbps ?? 44,
      };
    });
  }, [activityRange, trafficSeries]);

  const topIncident = useMemo(() => {
    const active = incidents.filter((i) => i.status !== 'resolved');
    return [...active].sort((a, b) => b.riskScore - a.riskScore)[0] ?? null;
  }, [incidents]);

  const topDevice = useMemo(
    () => (topIncident ? devices.find((d) => d.id === topIncident.deviceId) : undefined),
    [devices, topIncident],
  );

  const controlMap = {
    patientCriticalProtection:
      safetyControls.find((c) => c.id === 'patient-critical-protection')?.enabled ?? true,
    inUseDeviceLock:
      safetyControls.find((c) => c.id === 'in-use-device-lock')?.enabled ?? true,
    fullIsolationApproval:
      safetyControls.find((c) => c.id === 'full-isolation-approval')?.enabled ?? true,
    circuitBreakerTripped: circuitBreaker.status === 'tripped',
  };

  const targetIpForTop = useMemo(() => {
    if (!topIncident) return '185.220.101.44';
    const match = suspiciousDestinations.find((d) =>
      d.affectedDevices.includes(topIncident.deviceName),
    );
    return match?.ip ?? '185.220.101.44';
  }, [suspiciousDestinations, topIncident]);

  const ladderEvaluation = useMemo(() => {
    return CONTAINMENT_LADDER.map((stage) => {
      const check = topDevice
        ? evaluateContainmentSafety(topDevice, stage.level, controlMap, false)
        : { allowed: true, requiresApproval: false, reason: '' };
      return {
        level: stage.level,
        allowed: check.allowed,
        isRecommended: topIncident?.recommendedLevel === stage.level,
      };
    });
  }, [controlMap, topDevice, topIncident]);

  const lockedFromLevel = ladderEvaluation.find((s) => !s.allowed)?.level ?? null;

  // Row 1 KPI Metrics
  const kpiStats = useMemo(() => {
    const connectedDevices = devices.filter(
      (d) => d.status !== 'offline' && d.status !== 'isolated',
    ).length;
    const instruments = devices.filter((d) => CLINICAL_INSTRUMENT_TYPES.has(d.type));
    const connectedInstruments = instruments.filter(
      (d) => d.status !== 'offline' && d.status !== 'isolated',
    ).length;
    const activeInstrumentsInCare = instruments.filter((d) => d.inUse).length;
    const devicesAtRisk = devices.filter(
      (d) => d.riskScore >= 45 || d.status === 'under_review',
    ).length;
    const criticalAlerts = incidents.filter(
      (i) => i.status !== 'resolved' && i.severity === 'critical',
    ).length;

    return {
      totalDevices: devices.length,
      connectedDevices,
      totalInstruments: instruments.length,
      connectedInstruments,
      activeInstrumentsInCare,
      activeThreats: metrics.activeIncidents,
      criticalAlerts,
      devicesAtRisk,
      systemHealth: metrics.systemHealth,
    };
  }, [devices, incidents, metrics.activeIncidents, metrics.systemHealth]);

  // Row 3 Card 1: Most attacked devices
  const mostAttackedDevices = useMemo(() => {
    const eventCountByDevice = new Map<string, number>();
    for (const evt of events) {
      if (evt.isFalsePositive) continue;
      eventCountByDevice.set(evt.deviceId, (eventCountByDevice.get(evt.deviceId) ?? 0) + 1);
    }

    const hitCountByName = new Map<string, number>();
    for (const dest of suspiciousDestinations) {
      for (const name of dest.affectedDevices) {
        hitCountByName.set(name, (hitCountByName.get(name) ?? 0) + dest.hitCount);
      }
    }

    return [...devices]
      .filter((d) => d.riskScore > 0)
      .map((device) => {
        const inc = incidents.find((i) => i.deviceId === device.id && i.status !== 'resolved');
        const alertCount = eventCountByDevice.get(device.id) ?? 0;
        const externalHits = hitCountByName.get(device.name) ?? 0;
        const attackCount = Math.max(1, alertCount + Math.round(externalHits / 10));
        return {
          device,
          incident: inc,
          attackCount,
          externalHits,
        };
      })
      .sort((a, b) => b.device.riskScore - a.device.riskScore)
      .slice(0, 5);
  }, [devices, events, incidents, suspiciousDestinations]);

  // Row 3 Card 2: Attack types breakdown (donut chart)
  const attackBreakdown = useMemo(() => {
    const buckets: Record<string, number> = {
      'Outbound C2 / Beacon': 0,
      'Brute Force & Creds': 0,
      'CUSUM Traffic Drift': 0,
      'Lateral & DNS': 0,
    };

    for (const inc of incidents) {
      if (inc.status === 'resolved') continue;
      const dt = inc.detectionType.toLowerCase();
      if (dt.includes('c2') || dt.includes('beacon')) {
        buckets['Outbound C2 / Beacon'] += 1;
      } else if (dt.includes('brute') || dt.includes('probe') || dt.includes('smb')) {
        buckets['Brute Force & Creds'] += 1;
      } else if (dt.includes('cusum') || dt.includes('flood') || dt.includes('burst')) {
        buckets['CUSUM Traffic Drift'] += 1;
      } else {
        buckets['Lateral & DNS'] += 1;
      }
    }

    const colors = ['#FF5A3C', '#F2B84B', '#7CF2C0', '#8F9A94'];
    return Object.entries(buckets)
      .map(([name, value], idx) => ({
        name,
        value,
        color: colors[idx % colors.length],
      }))
      .filter((item) => item.value > 0);
  }, [incidents]);

  // Row 3 Card 3: Recent alerts feed
  const recentAlerts = useMemo(
    () => events.filter((e) => !e.isFalsePositive).slice(0, 5),
    [events],
  );

  // Row 4 Card 1: Device status overview table rows
  const deviceStatusRows = useMemo(
    () => [...devices].sort((a, b) => b.riskScore - a.riskScore).slice(0, 6),
    [devices],
  );

  // Row 4 Card 2: Instruments overview compact list
  const instrumentRows = useMemo(() => {
    return devices
      .filter((d) => CLINICAL_INSTRUMENT_TYPES.has(d.type))
      .sort((a, b) => b.riskScore - a.riskScore)
      .slice(0, 6);
  }, [devices]);

  const handleConfirmNextMove = async () => {
    if (!topIncident) return;
    await executeContainment({
      deviceId: topIncident.deviceId,
      incidentId: topIncident.id,
      level: topIncident.recommendedLevel,
      reason: topIncident.recommendationReason,
      targetIp: targetIpForTop,
      performedBy: APP_CONFIG.analyst.name,
      overrideApproval: true,
    });
    setConfirmExecuteOpen(false);
  };

  if (loading && devices.length === 0) {
    return <LoadingState label="Connecting to hospital telemetry pulse..." />;
  }

  return (
    <div className="space-y-4">
      <PageHeader
        className="mb-3"
        eyebrow={`${environmentMode === 'shadow' ? 'SHADOW MODE' : 'LIVE COMMAND CENTER'} · ${selectedHospital.toUpperCase()} · ${kpiStats.connectedDevices}/${kpiStats.totalDevices} DEVICES CONNECTED`}
        title={
          topIncident ? (
            <>
              {topIncident.deviceName} flagged for{' '}
              {topIncident.detectionType.toLowerCase()}.{' '}
              <span className="italic text-tg-coral">We can still protect it.</span>
            </>
          ) : (
            <>
              All clinical wards nominal.{' '}
              <span className="italic text-tg-mint">Passive sensors watching cleanly.</span>
            </>
          )
        }
        actions={
          <>
            <button
              type="button"
              onClick={() => setScenarioModalOpen(true)}
              className="inline-flex h-9 items-center gap-2 rounded-full border border-tg-amber/40 bg-tg-amber/12 px-4 text-[12px] font-medium text-tg-amber hover:border-tg-mint/60 hover:bg-tg-mint/10 hover:text-tg-mint"
            >
              <FlaskConical className="h-3.5 w-3.5" />
              Run Attack Scenario
            </button>
            <button
              type="button"
              onClick={() => void resetAllSimulation()}
              className="inline-flex h-9 items-center gap-2 rounded-full border border-tg-borderStrong bg-tg-surface px-4 text-[12px] font-medium text-tg-textSecondary hover:border-tg-mint/60 hover:bg-tg-mint/10 hover:text-tg-mint"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </>
        }
      />

      {/* ROW 1: KPI STRIP (6 equal stat cards) */}
      <section className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        <Link
          to="/app/devices"
          className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-4 transition-colors hover:border-tg-mint/50"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-label text-tg-textMuted">DEVICES CONNECTED</span>
            <MiniSparkline color="#7CF2C0" points={[54, 55, 56, 56, 57, kpiStats.connectedDevices]} />
          </div>
          <div className="mt-2.5 flex items-baseline gap-1 font-display text-[30px] font-medium leading-none text-tg-mint">
            <CountUp value={kpiStats.connectedDevices} />
            <span className="font-mono text-[12px] text-tg-textMuted">/{kpiStats.totalDevices}</span>
          </div>
          <div className="mt-2 flex items-center gap-1 text-[11px] text-tg-mint">
            <ArrowUpRight className="h-3 w-3" />
            <span>95% reachable</span>
          </div>
        </Link>

        <Link
          to="/app/devices"
          className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-4 transition-colors hover:border-tg-mint/50"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-label text-tg-textMuted">INSTRUMENTS</span>
            <MiniSparkline color="#7CF2C0" points={[44, 46, 46, 47, 48, kpiStats.connectedInstruments]} />
          </div>
          <div className="mt-2.5 flex items-baseline gap-1 font-display text-[30px] font-medium leading-none text-tg-mint">
            <CountUp value={kpiStats.connectedInstruments} />
            <span className="font-mono text-[12px] text-tg-textMuted">
              /{kpiStats.totalInstruments}
            </span>
          </div>
          <div className="mt-2 flex items-center gap-1 text-[11px] text-tg-textSecondary">
            <Cpu className="h-3 w-3 text-tg-mint" />
            <span>{kpiStats.activeInstrumentsInCare} in active care</span>
          </div>
        </Link>

        <Link
          to="/app/incidents"
          className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-4 transition-colors hover:border-tg-coral/50"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-label text-tg-textMuted">ACTIVE THREATS</span>
            <MiniSparkline color="#FF5A3C" points={[9, 10, 11, 13, 12, kpiStats.activeThreats]} />
          </div>
          <div className="mt-2.5 font-display text-[30px] font-medium leading-none text-tg-coral">
            <CountUp value={kpiStats.activeThreats} />
          </div>
          <div className="mt-2 flex items-center gap-1 text-[11px] text-tg-coral">
            <TrendingUp className="h-3 w-3" />
            <span>{metrics.devicesUnderContainment} contained</span>
          </div>
        </Link>

        <Link
          to="/app/incidents"
          className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-4 transition-colors hover:border-tg-coral/50"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-label text-tg-textMuted">CRITICAL ALERTS</span>
            <MiniSparkline color="#FF5A3C" points={[1, 2, 2, 3, 2, kpiStats.criticalAlerts]} />
          </div>
          <div className="mt-2.5 font-display text-[30px] font-medium leading-none text-tg-coral">
            <CountUp value={kpiStats.criticalAlerts} />
          </div>
          <div className="mt-2 flex items-center gap-1 text-[11px] text-tg-textSecondary">
            <ShieldAlert className="h-3 w-3 text-tg-coral" />
            <span>Score ≥ {APP_CONFIG.incidentThreshold}</span>
          </div>
        </Link>

        <Link
          to="/app/devices"
          className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-4 transition-colors hover:border-tg-amber/50"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-label text-tg-textMuted">DEVICES AT RISK</span>
            <MiniSparkline color="#F2B84B" points={[5, 6, 7, 6, 8, kpiStats.devicesAtRisk]} />
          </div>
          <div className="mt-2.5 font-display text-[30px] font-medium leading-none text-tg-amber">
            <CountUp value={kpiStats.devicesAtRisk} />
          </div>
          <div className="mt-2 flex items-center gap-1 text-[11px] text-tg-amber">
            <ArrowDownRight className="h-3 w-3" />
            <span>Elevated watch</span>
          </div>
        </Link>

        <Link
          to="/app/safety"
          className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-4 transition-colors hover:border-tg-mint/50"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-label text-tg-textMuted">SYSTEM HEALTH</span>
            <MiniSparkline color="#7CF2C0" points={[98, 99, 98, 99, 99, kpiStats.systemHealth]} />
          </div>
          <div className="mt-2.5 flex items-baseline gap-0.5 font-display text-[30px] font-medium leading-none text-tg-mint">
            <CountUp value={kpiStats.systemHealth} />
            <span className="text-[16px]">%</span>
          </div>
          <div className="mt-2 flex items-center gap-1 text-[11px] text-tg-mint">
            <Activity className="h-3 w-3" />
            <span>Safety gate active</span>
          </div>
        </Link>
      </section>

      {/* ROW 2: Live Attack Activity (8 cols) + Next Safe Move (4 cols) */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-stretch">
        <div className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-5 sm:p-6 lg:col-span-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono-label text-tg-textMuted">LIVE ATTACK ACTIVITY</span>
              <div className="inline-flex rounded-full border border-tg-border bg-tg-surface2 p-0.5">
                {(['1h', '24h', '7d'] as const).map((range) => (
                  <button
                    key={range}
                    type="button"
                    onClick={() => handleRangeChange(range)}
                    className={cn(
                      'rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase transition-colors',
                      activityRange === range
                        ? 'border-tg-mint/60 bg-tg-mint/10 text-tg-mint'
                        : 'border-transparent text-tg-textSecondary hover:border-tg-mint/35 hover:text-tg-text',
                    )}
                  >
                    {range}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-4">
              <span className="hidden sm:inline-flex items-center gap-1.5 font-mono text-[10px] text-tg-textMuted">
                <span className="h-1.5 w-1.5 rounded-full bg-tg-mint" />
                EVENTS / MIN
              </span>
              <span className="font-mono-label text-tg-coral">
                THRESHOLD {APP_CONFIG.incidentThreshold}
              </span>
            </div>
          </div>

          <div className="flex-1 min-h-[240px]">
            <TrafficChart
              data={chartSeries}
              mode="events"
              height="100%"
              threshold={APP_CONFIG.incidentThreshold}
            />
          </div>
        </div>

        <aside className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-5 sm:p-6 lg:col-span-4">
          {topIncident ? (
            <>
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-label text-tg-textMuted">NEXT SAFE MOVE</span>
                  <StatusBadge tone="coral">
                    {topIncident.severity.toUpperCase()} · TIER {topIncident.safetyTier}
                  </StatusBadge>
                </div>

                <h2 className="mt-3 font-display text-[24px] font-medium leading-[1.2] text-tg-text">
                  {topIncident.recommendedLevel === 'L2'
                    ? `Block ${targetIpForTop}`
                    : topIncident.recommendedPlaybookName}
                </h2>

                {topDevice && (
                  <div className="mt-3 flex items-center justify-between gap-2 rounded-inner border border-tg-border bg-tg-surface2 px-3.5 py-2.5">
                    <div className="min-w-0">
                      <div className="text-[12px] font-semibold text-tg-text">
                        {topDevice.name}{' '}
                        <span className="font-mono text-[11px] font-normal text-tg-textMuted">
                          {topDevice.ipAddress}
                        </span>
                      </div>
                      <div className="truncate text-[11px] text-tg-textSecondary">
                        {topDevice.department} · {topDevice.networkState.vlan}
                      </div>
                    </div>
                    <div className="shrink-0 text-right font-mono text-[11px]">
                      <div className="text-tg-coral">RISK {topIncident.riskScore}</div>
                      <div className="text-tg-textMuted">{topDevice.currentReqPerMin} req/m</div>
                    </div>
                  </div>
                )}

                <p className="mt-3 text-[13px] leading-[20px] text-tg-textSecondary">
                  {topIncident.recommendationReason}
                </p>

                <div className="mt-4">
                  <div className="grid grid-cols-6 gap-1.5">
                    {ladderEvaluation.map((seg) => (
                      <div
                        key={seg.level}
                        title={`${seg.level}${!seg.allowed ? ' (Locked)' : seg.isRecommended ? ' (Recommended)' : ''}`}
                        className={cn(
                          'h-2 rounded-full transition-colors',
                          seg.isRecommended
                            ? 'bg-tg-coral'
                            : !seg.allowed
                              ? 'tg-hatched border border-tg-borderStrong'
                              : 'bg-tg-borderStrong',
                        )}
                      />
                    ))}
                  </div>
                  <div className="mt-2 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.08em]">
                    <span className="text-tg-textMuted">L0</span>
                    <span className="text-tg-coral">{topIncident.recommendedLevel} NOW</span>
                    <span className="text-tg-textMuted">
                      {lockedFromLevel ? `${lockedFromLevel} LOCKED` : 'L5 APPROVAL'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setConfirmExecuteOpen(true)}
                  className="flex h-10 items-center justify-center rounded-full bg-tg-coral px-4 text-[12px] font-semibold text-tg-bg transition-opacity hover:opacity-90"
                >
                  Apply {topIncident.recommendedLevel}
                </button>
                <Link
                  to={`/app/incidents/${topIncident.id}`}
                  className="flex h-10 items-center justify-center rounded-full border border-tg-borderStrong bg-tg-surface2 px-4 text-[12px] font-medium text-tg-text hover:border-tg-mint/50 hover:text-tg-mint"
                >
                  View in Triage
                </Link>
              </div>
            </>
          ) : (
            <EmptyState
              title="No open containment needed"
              description="All clinical instruments are operating cleanly. Run an attack scenario to test automated triage."
              action={
                <button
                  type="button"
                  onClick={() => setScenarioModalOpen(true)}
                  className="rounded-full border border-tg-mint/55 bg-tg-mint/12 px-4 py-2 text-[12px] font-semibold text-tg-mint"
                >
                  Run Attack Scenario
                </button>
              }
            />
          )}
        </aside>
      </section>

      {/* ROW 3: Most Attacked Devices | Attack Types Breakdown | Recent Alerts */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:items-stretch">
        {/* Card 1: Most attacked devices */}
        <div className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-5">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <span className="font-mono-label text-tg-textMuted">MOST ATTACKED DEVICES</span>
              <Link
                to="/app/incidents"
                className="font-mono text-[10px] uppercase tracking-[0.08em] text-tg-mint hover:underline"
              >
                Triage →
              </Link>
            </div>

            {mostAttackedDevices.length === 0 ? (
              <EmptyState title="No active targets" description="No devices are currently flagged." />
            ) : (
              <div className="space-y-2.5">
                {mostAttackedDevices.map(({ device, incident, attackCount }) => {
                  const pct = Math.min(100, Math.round((device.riskScore / 150) * 100));
                  const barColor =
                    device.riskScore >= 100
                      ? 'bg-tg-coral'
                      : device.riskScore >= 45
                        ? 'bg-tg-amber'
                        : 'bg-tg-mint';
                  return (
                    <Link
                      key={device.id}
                      to={incident ? `/app/incidents/${incident.id}` : `/app/devices/${device.id}`}
                      className="block rounded-inner border border-tg-border bg-tg-surface2/60 p-3 transition-colors hover:border-tg-borderStrong"
                    >
                      <div className="flex items-center justify-between gap-2 text-[12px]">
                        <div className="min-w-0">
                          <span className="font-semibold text-tg-text">{device.name}</span>
                          <span className="ml-2 text-[11px] text-tg-textMuted">
                            {device.department}
                          </span>
                        </div>
                        <span className="shrink-0 font-mono text-[11px] text-tg-textSecondary">
                          {attackCount} events ·{' '}
                          <span
                            className={
                              device.riskScore >= 100 ? 'font-semibold text-tg-coral' : 'text-tg-amber'
                            }
                          >
                            {device.riskScore}
                          </span>
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-tg-bg">
                        <div className={cn('h-full rounded-full', barColor)} style={{ width: `${pct}%` }} />
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Card 2: Attack types breakdown */}
        <div className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-5">
          <div className="mb-3 flex items-center justify-between">
            <span className="font-mono-label text-tg-textMuted">ATTACK TYPES BREAKDOWN</span>
            <Link
              to="/app/detection"
              className="font-mono text-[10px] uppercase tracking-[0.08em] text-tg-mint hover:underline"
            >
              Detection →
            </Link>
          </div>

          {attackBreakdown.length === 0 ? (
            <EmptyState title="No attack vectors" description="No active incidents categorized." />
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 sm:flex-row">
              <div className="relative h-[175px] w-[175px] shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={attackBreakdown}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={74}
                      paddingAngle={3}
                      stroke="none"
                      isAnimationActive={false}
                    >
                      {attackBreakdown.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#1A211E',
                        borderColor: '#2F3A36',
                        borderRadius: '14px',
                        fontSize: '12px',
                        color: '#E9E4D8',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-display text-[26px] font-medium leading-none text-tg-text tabular-nums">
                    {kpiStats.activeThreats}
                  </span>
                  <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-tg-textMuted">
                    Active
                  </span>
                </div>
              </div>

              <div className="w-full flex-1 space-y-2">
                {attackBreakdown.map((item) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between rounded-inner border border-tg-border bg-tg-surface2/70 px-3 py-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="truncate text-[12px] text-tg-text">{item.name}</span>
                    </div>
                    <span className="ml-2 font-mono text-[12px] font-semibold text-tg-text tabular-nums">
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Card 3: Recent alerts feed */}
        <div className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-5">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <span className="font-mono-label text-tg-textMuted">RECENT ALERTS</span>
              <Link
                to="/app/detection"
                className="font-mono text-[10px] uppercase tracking-[0.08em] text-tg-mint hover:underline"
              >
                All Events →
              </Link>
            </div>

            {recentAlerts.length === 0 ? (
              <EmptyState title="Alert feed quiet" description="No confirmed anomalies detected." />
            ) : (
              <div className="space-y-2.5">
                {recentAlerts.map((evt) => (
                  <Link
                    key={evt.id}
                    to={evt.linkedIncidentId ? `/app/incidents/${evt.linkedIncidentId}` : '/app/detection'}
                    className="flex items-start justify-between gap-3 rounded-inner border border-tg-border bg-tg-surface2/60 p-3 transition-colors hover:border-tg-borderStrong"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[12px] font-semibold text-tg-text">
                          {evt.deviceName}
                        </span>
                        <span className="font-mono text-[10px] text-tg-textMuted">
                          {formatRelativeTime(evt.timestamp)}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-tg-textSecondary">
                        {evt.description}
                      </p>
                    </div>
                    <StatusBadge
                      tone={
                        evt.severity === 'critical'
                          ? 'coral'
                          : evt.severity === 'high'
                            ? 'amber'
                            : 'mint'
                      }
                    >
                      {evt.severity}
                    </StatusBadge>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ROW 4: Device status overview | Instruments overview | Mini connection map preview */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-stretch">
        {/* Device status overview table (5 cols) */}
        <div className="flex flex-col rounded-card border border-tg-border bg-tg-surface p-5 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <span className="font-mono-label text-tg-textMuted">DEVICE STATUS OVERVIEW</span>
            <Link
              to="/app/devices"
              className="font-mono text-[10px] uppercase tracking-[0.08em] text-tg-mint hover:underline"
            >
              Inventory →
            </Link>
          </div>

          <div className="flex-1 overflow-x-auto">
            <table className="w-full text-left text-[12px]">
              <thead>
                <tr className="border-b border-tg-border font-mono text-[10px] uppercase tracking-[0.08em] text-tg-textMuted">
                  <th className="pb-2 font-medium">Device</th>
                  <th className="pb-2 font-medium">Type</th>
                  <th className="pb-2 font-medium">Status</th>
                  <th className="pb-2 font-medium">Seen</th>
                  <th className="pb-2 text-right font-medium">Risk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-tg-border">
                {deviceStatusRows.map((d) => (
                  <tr key={d.id} className="hover:bg-tg-surface2/50">
                    <td className="py-2.5 font-medium text-tg-text">
                      <Link to={`/app/devices/${d.id}`} className="hover:text-tg-mint">
                        {d.name}
                      </Link>
                    </td>
                    <td className="py-2.5 text-tg-textSecondary">{d.type}</td>
                    <td className="py-2.5">
                      <StatusBadge
                        tone={
                          d.status === 'online'
                            ? 'mint'
                            : d.status === 'isolated'
                              ? 'coral'
                              : d.status === 'offline'
                                ? 'neutral'
                                : 'amber'
                        }
                        dot
                      >
                        {d.status.replace('_', ' ')}
                      </StatusBadge>
                    </td>
                    <td className="py-2.5 font-mono text-[11px] text-tg-textMuted">
                      {formatRelativeTime(d.lastSeen)}
                    </td>
                    <td
                      className={cn(
                        'py-2.5 text-right font-display text-[15px] font-medium tabular-nums',
                        d.riskScore >= 100
                          ? 'text-tg-coral'
                          : d.riskScore >= 45
                            ? 'text-tg-amber'
                            : 'text-tg-mint',
                      )}
                    >
                      {d.riskScore}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Instruments overview compact list (4 cols) */}
        <div className="flex flex-col rounded-card border border-tg-border bg-tg-surface p-5 lg:col-span-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="font-mono-label text-tg-textMuted">
              INSTRUMENTS OVERVIEW ({kpiStats.connectedInstruments}/{kpiStats.totalInstruments})
            </span>
            <Link
              to="/app/devices"
              className="font-mono text-[10px] uppercase tracking-[0.08em] text-tg-mint hover:underline"
            >
              All Clinical →
            </Link>
          </div>

          <div className="flex-1 space-y-2">
            {instrumentRows.map((inst) => (
              <Link
                key={inst.id}
                to={`/app/devices/${inst.id}`}
                className="flex items-center justify-between gap-2 rounded-inner border border-tg-border bg-tg-surface2/60 px-3 py-2 transition-colors hover:border-tg-borderStrong"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        'h-2 w-2 rounded-full',
                        inst.status === 'offline'
                          ? 'bg-tg-textMuted'
                          : inst.riskScore >= 100
                            ? 'bg-tg-coral'
                            : 'bg-tg-mint',
                      )}
                    />
                    <span className="text-[12px] font-semibold text-tg-text">{inst.name}</span>
                    <span className="text-[11px] text-tg-textMuted">{inst.type}</span>
                  </div>
                  <div className="mt-0.5 truncate pl-4 text-[10px] text-tg-textSecondary">
                    {inst.usageContext}
                  </div>
                </div>
                <StatusBadge tone={inst.inUse ? 'mint' : 'neutral'}>
                  {inst.inUse ? 'Connected · Care' : 'Standby'}
                </StatusBadge>
              </Link>
            ))}
          </div>
        </div>

        {/* Mini connection map preview (3 cols) */}
        <div className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-5 lg:col-span-3">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Network className="h-3.5 w-3.5 text-tg-coral" />
                <span className="font-mono-label text-tg-textMuted">THREAT MAP PREVIEW</span>
              </div>
              <span className="font-mono text-[10px] text-tg-coral">
                {suspiciousDestinations.length} ORIGINS
              </span>
            </div>

            <div className="rounded-inner border border-tg-border bg-tg-bg/70 p-2.5">
              <svg viewBox="0 0 260 190" className="h-44 w-full" aria-label="Mini Threat Connection Map">
                {/* Ward zones */}
                <rect x="8" y="48" width="116" height="62" rx="8" fill="#121816" stroke="#1E2623" />
                <rect x="136" y="48" width="116" height="62" rx="8" fill="#121816" stroke="#1E2623" />
                <rect x="8" y="120" width="116" height="62" rx="8" fill="#121816" stroke="#1E2623" />
                <rect x="136" y="120" width="116" height="62" rx="8" fill="#121816" stroke="#1E2623" />
                <text x="16" y="61" fill="#8F9A94" fontSize="7" fontFamily="JetBrains Mono">
                  RADIOLOGY
                </text>
                <text x="144" y="61" fill="#8F9A94" fontSize="7" fontFamily="JetBrains Mono">
                  ICU & ACUTE
                </text>
                <text x="16" y="133" fill="#8F9A94" fontSize="7" fontFamily="JetBrains Mono">
                  PATHOLOGY
                </text>
                <text x="144" y="133" fill="#8F9A94" fontSize="7" fontFamily="JetBrains Mono">
                  ADMIN
                </text>

                {/* Animated dotted threat connectors above backgrounds, below nodes */}
                <path
                  d="M 66 24 Q 44 50 38 82"
                  fill="none"
                  stroke="#F2B84B"
                  strokeWidth="1.6"
                  strokeDasharray="4 3"
                  className="animate-tg-dash"
                />
                <path
                  d="M 190 24 Q 174 52 162 82"
                  fill="none"
                  stroke="#FF5A3C"
                  strokeWidth="1.8"
                  strokeDasharray="4 3"
                  className="animate-tg-dash"
                />
                <path
                  d="M 164 152 Q 100 118 38 82"
                  fill="none"
                  stroke="#FF5A3C"
                  strokeWidth="1.8"
                  strokeDasharray="4 3"
                  className="animate-tg-dash"
                />

                {/* Attacker nodes */}
                <rect x="26" y="8" width="80" height="16" rx="8" fill="#1A211E" stroke="#F2B84B" />
                <text x="66" y="19" textAnchor="middle" fill="#E9E4D8" fontSize="7" fontFamily="JetBrains Mono">
                  185.220.101.44
                </text>
                <rect x="150" y="8" width="80" height="16" rx="8" fill="#1A211E" stroke="#FF5A3C" />
                <text x="190" y="19" textAnchor="middle" fill="#E9E4D8" fontSize="7" fontFamily="JetBrains Mono">
                  45.142.212.19
                </text>

                {/* Device nodes */}
                <circle cx="38" cy="82" r="5" fill="#FF5A3C" stroke="#0B0F0E" strokeWidth="1.2" />
                <text x="47" y="85" fill="#E9E4D8" fontSize="8" fontFamily="Inter">
                  MRI-01
                </text>
                <circle cx="162" cy="82" r="5" fill="#FF5A3C" stroke="#0B0F0E" strokeWidth="1.2" />
                <text x="171" y="85" fill="#E9E4D8" fontSize="8" fontFamily="Inter">
                  Pump-04
                </text>
                <circle cx="164" cy="152" r="5" fill="#F2B84B" stroke="#0B0F0E" strokeWidth="1.2" />
                <text x="173" y="155" fill="#E9E4D8" fontSize="8" fontFamily="Inter">
                  Printer-07
                </text>
                <circle cx="38" cy="152" r="4.5" fill="#7CF2C0" />
                <text x="47" y="155" fill="#A9B2AD" fontSize="8" fontFamily="Inter">
                  Lab-03
                </text>
              </svg>
            </div>
          </div>

          <Link
            to="/app/devices"
            className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-full border border-tg-mint/55 bg-tg-mint/12 px-4 text-[12px] font-semibold text-tg-mint transition-colors hover:bg-tg-mint/20"
          >
            <span>Open full map</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>

      <AttackScenarioModal
        open={scenarioModalOpen}
        onClose={() => setScenarioModalOpen(false)}
        onTriggerScenario={runAttackScenario}
        onResetSimulation={resetAllSimulation}
        activeScenario={activeScenario}
      />

      {topIncident && (
        <ConfirmationDialog
          open={confirmExecuteOpen}
          title={`Approve ${topIncident.recommendedLevel} for ${topIncident.deviceName}`}
          description={topIncident.recommendationReason}
          confirmLabel={`Execute ${topIncident.recommendedLevel} (Simulated)`}
          tone="danger"
          details={[
            `Incident: ${topIncident.id} (Risk Score ${topIncident.riskScore})`,
            `Target Device: ${topIncident.deviceName} · Tier ${topIncident.safetyTier}`,
            'Action is reversible via Rollback and logged to the SHA-256 audit chain.',
          ]}
          onCancel={() => setConfirmExecuteOpen(false)}
          onConfirm={() => void handleConfirmNextMove()}
        />
      )}
    </div>
  );
}
