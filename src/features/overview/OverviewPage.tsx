import { FlaskConical, RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { TrafficChart } from '@/components/charts/TrafficChart';
import { AttackScenarioModal } from '@/components/common/AttackScenarioModal';
import { ConfirmationDialog } from '@/components/common/ConfirmationDialog';
import { CountUp } from '@/components/common/CountUp';
import { LoadingState } from '@/components/common/LoadingState';
import { PageHeader } from '@/components/layout/PageHeader';
import { useDashboardBootstrap, useDashboardMetrics } from '@/hooks/useDashboard';
import { useSimulation } from '@/hooks/useSimulation';
import { useDashboardStore } from '@/store/dashboardStore';
import { useDeviceStore } from '@/store/deviceStore';
import { useIncidentStore } from '@/store/incidentStore';
import { useSystemStore } from '@/store/systemStore';
import { APP_CONFIG, CONTAINMENT_LADDER } from '@/utils/constants';
import { cn } from '@/utils/formatters';
import { evaluateContainmentSafety } from '@/utils/riskCalculator';

export function OverviewPage() {
  const { loading } = useDashboardBootstrap();
  const metrics = useDashboardMetrics();
  const { executeContainment, runAttackScenario, resetAllSimulation } = useSimulation();

  const devices = useDeviceStore((s) => s.devices);
  const incidents = useIncidentStore((s) => s.incidents);
  const trafficRange = useDashboardStore((s) => s.trafficRange);
  const setTrafficRange = useDashboardStore((s) => s.setTrafficRange);
  const trafficSeries = useDashboardStore((s) => s.trafficSeries);
  const activeScenario = useDashboardStore((s) => s.activeScenario);
  const suspiciousDestinations = useDashboardStore((s) => s.suspiciousDestinations);

  const selectedHospital = useSystemStore((s) => s.selectedHospital);
  const environmentMode = useSystemStore((s) => s.environmentMode);
  const auditLogs = useSystemStore((s) => s.auditLogs);
  const auditChainVerified = useSystemStore((s) => s.auditChainVerified);
  const safetyEvents = useSystemStore((s) => s.safetyEvents);
  const safetyControls = useSystemStore((s) => s.safetyControls);
  const circuitBreaker = useSystemStore((s) => s.circuitBreaker);

  const [scenarioModalOpen, setScenarioModalOpen] = useState(false);
  const [confirmExecuteOpen, setConfirmExecuteOpen] = useState(false);

  const topIncident = useMemo(() => {
    const active = incidents.filter((i) => i.status !== 'resolved');
    return [...active].sort((a, b) => b.riskScore - a.riskScore)[0] ?? null;
  }, [incidents]);

  const topDevice = useMemo(
    () => (topIncident ? devices.find((d) => d.id === topIncident.deviceId) : undefined),
    [devices, topIncident],
  );

  const blockedUnsafeCount = useMemo(() => {
    const auditBlocked = auditLogs.filter((l) => l.status === 'blocked').length;
    const safetyBlocked = safetyEvents.filter(
      (e) => e.outcome === 'blocked' || e.outcome === 'paused',
    ).length;
    return Math.max(auditBlocked, safetyBlocked);
  }, [auditLogs, safetyEvents]);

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
    <div>
      <PageHeader
        eyebrow={`${environmentMode === 'shadow' ? 'SHADOW MODE' : 'LIVE'} · ${selectedHospital.toUpperCase()} · ${metrics.totalDevices} DEVICES WATCHED`}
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

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* LEFT COLUMN (8 cols): Wide Pulse Line + Four Compact Stats */}
        <div className="lg:col-span-8 space-y-5">
          {/* Hospital Pulse Card */}
          <section className="rounded-card border border-tg-border bg-tg-surface p-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="font-mono-label text-tg-textMuted">
                  HOSPITAL PULSE · LAST {trafficRange}
                </span>
                <div className="inline-flex rounded-full border border-tg-border bg-tg-surface2 p-0.5">
                  {(['1H', '6H', '24H'] as const).map((range) => (
                    <button
                      key={range}
                      type="button"
                      onClick={() => setTrafficRange(range)}
                      className={cn(
                        'rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium transition-colors',
                        trafficRange === range
                          ? 'border-tg-mint/60 bg-tg-mint/10 text-tg-mint'
                          : 'border-transparent text-tg-textSecondary hover:border-tg-mint/35 hover:text-tg-text',
                      )}
                    >
                      {range}
                    </button>
                  ))}
                </div>
              </div>

              <span className="font-mono-label text-tg-coral">
                THRESHOLD {APP_CONFIG.incidentThreshold}
              </span>
            </div>

            <TrafficChart
              data={trafficSeries}
              mode="events"
              height={235}
              threshold={APP_CONFIG.incidentThreshold}
            />
          </section>

          {/* Four Compact Stats in Fraunces */}
          <section className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
            <Link
              to="/incidents"
              className="animate-tg-fade-up rounded-card border border-tg-border bg-tg-surface p-5 transition-colors hover:border-tg-borderStrong"
            >
              <div className="font-mono-label text-tg-textMuted">OPEN INCIDENTS</div>
              <div className="mt-2.5 font-display text-[36px] font-medium leading-none text-tg-coral">
                <CountUp value={metrics.activeIncidents} />
              </div>
              <div className="mt-2 text-[12px] text-tg-textSecondary">
                {metrics.criticalThreats} critical
              </div>
            </Link>

            <Link
              to="/playbooks"
              className="animate-tg-fade-up rounded-card border border-tg-border bg-tg-surface p-5 transition-colors hover:border-tg-borderStrong"
              style={{ animationDelay: '40ms' }}
            >
              <div className="font-mono-label text-tg-textMuted">CONTAINED</div>
              <div className="mt-2.5 font-display text-[36px] font-medium leading-none text-tg-mint">
                <CountUp value={metrics.devicesUnderContainment} />
              </div>
              <div className="mt-2 text-[12px] text-tg-textSecondary">reversible</div>
            </Link>

            <Link
              to="/safety"
              className="animate-tg-fade-up rounded-card border border-tg-border bg-tg-surface p-5 transition-colors hover:border-tg-borderStrong"
              style={{ animationDelay: '80ms' }}
            >
              <div className="font-mono-label text-tg-textMuted">BLOCKED UNSAFE ACTIONS</div>
              <div className="mt-2.5 font-display text-[36px] font-medium leading-none text-tg-amber">
                <CountUp value={blockedUnsafeCount} />
              </div>
              <div className="mt-2 text-[12px] text-tg-textSecondary">by safety gate</div>
            </Link>

            <Link
              to="/audit"
              className="animate-tg-fade-up rounded-card border border-tg-border bg-tg-surface p-5 transition-colors hover:border-tg-borderStrong"
              style={{ animationDelay: '120ms' }}
            >
              <div className="font-mono-label text-tg-textMuted">AUDIT CHAIN</div>
              <div
                className={cn(
                  'mt-2.5 font-display text-[30px] font-medium leading-none',
                  auditChainVerified === false
                    ? 'text-tg-coral'
                    : auditChainVerified
                      ? 'text-tg-mint'
                      : 'text-tg-text',
                )}
              >
                {auditChainVerified === false
                  ? 'Tampered'
                  : auditChainVerified
                    ? 'Intact'
                    : 'Unverified'}
              </div>
              <div className="mt-2 text-[12px] text-tg-textSecondary">
                {auditChainVerified ? 'hash-verified' : `${auditLogs.length} chained logs`}
              </div>
            </Link>
          </section>
        </div>

        {/* RIGHT COLUMN (4 cols): Next Safe Move */}
        <aside className="lg:col-span-4 flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-6">
          {topIncident ? (
            <>
              <div>
                <div className="font-mono-label text-tg-textMuted">NEXT SAFE MOVE</div>
                <h2 className="mt-3 font-display text-[26px] font-medium leading-[1.18] text-tg-text">
                  {topIncident.recommendedLevel === 'L2'
                    ? `Block ${targetIpForTop}`
                    : topIncident.recommendedPlaybookName}
                </h2>
                <p className="mt-3 text-[13px] leading-[21px] text-tg-textSecondary">
                  Tier {topIncident.safetyTier}{' '}
                  {topIncident.safetyTier === 3 ? 'patient-critical device' : 'clinical asset'}
                  {topIncident.inUse ? ', active care in progress. ' : ', currently idle. '}
                  {topIncident.recommendationReason}
                </p>

                {/* 6-Segment L0-L5 Bar */}
                <div className="mt-7">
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

              <div className="mt-8 space-y-2.5">
                <button
                  type="button"
                  onClick={() => setConfirmExecuteOpen(true)}
                  className="flex h-11 w-full items-center justify-center rounded-full bg-tg-coral px-5 text-[13px] font-semibold text-tg-bg transition-opacity hover:opacity-90"
                >
                  Approve {topIncident.recommendedLevel} ·{' '}
                  {topIncident.inUse ? 'keeps care running' : 'simulated safe action'}
                </button>
                <Link
                  to={`/incidents/${topIncident.id}`}
                  className="flex h-11 w-full items-center justify-center rounded-full border border-tg-borderStrong bg-tg-surface2 px-5 text-[13px] font-medium text-tg-text hover:border-tg-textMuted"
                >
                  Why this move?
                </Link>
              </div>
            </>
          ) : (
            <div className="flex flex-1 flex-col justify-between">
              <div>
                <div className="font-mono-label text-tg-mint">SYSTEM CALM</div>
                <h2 className="mt-3 font-display text-[26px] font-medium text-tg-text">
                  No open containment needed
                </h2>
                <p className="mt-3 text-[13px] leading-[21px] text-tg-textSecondary">
                  All active incidents have been resolved or safely contained. Inject a simulated attack scenario to test automated triage.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setScenarioModalOpen(true)}
                className="mt-6 flex h-11 w-full items-center justify-center rounded-full border border-tg-mint/55 bg-tg-mint/12 px-5 text-[13px] font-semibold text-tg-mint hover:bg-tg-mint/20"
              >
                Run Attack Scenario
              </button>
            </div>
          )}
        </aside>
      </div>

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
