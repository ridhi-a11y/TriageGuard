import { CheckCircle2, Lock, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useMemo } from 'react';
import { CountUp } from '@/components/common/CountUp';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingState } from '@/components/common/LoadingState';
import { StatusBadge } from '@/components/common/StatusBadge';
import { PageHeader } from '@/components/layout/PageHeader';
import { useDeviceStore } from '@/store/deviceStore';
import { useIncidentStore } from '@/store/incidentStore';
import { useSystemStore } from '@/store/systemStore';
import { cn, formatRelativeTime } from '@/utils/formatters';

export function SafetyCentrePage() {
  const safetyControls = useSystemStore((s) => s.safetyControls);
  const toggleSafetyControl = useSystemStore((s) => s.toggleSafetyControl);
  const circuitBreaker = useSystemStore((s) => s.circuitBreaker);
  const recordContainmentForBreaker = useSystemStore((s) => s.recordContainmentForBreaker);
  const resetCircuitBreaker = useSystemStore((s) => s.resetCircuitBreaker);
  const addSafetyEvent = useSystemStore((s) => s.addSafetyEvent);
  const safetyEvents = useSystemStore((s) => s.safetyEvents);
  const addToast = useSystemStore((s) => s.addToast);

  const devices = useDeviceStore((s) => s.devices);
  const incidents = useIncidentStore((s) => s.incidents);

  const safetyMetrics = useMemo(() => {
    const enabledCount = safetyControls.filter((c) => c.enabled).length;
    const totalControls = Math.max(1, safetyControls.length);
    const score = Math.round((enabledCount / totalControls) * 100);

    const tier3Count = devices.filter((d) => d.safetyTier === 3).length;
    const tier3InUse = devices.filter((d) => d.safetyTier === 3 && d.inUse).length;
    const tier2Count = devices.filter((d) => d.safetyTier === 2).length;
    const tier1Count = devices.filter((d) => d.safetyTier === 1).length;

    const vulnCategories = [
      {
        label: 'Outbound C2 / Beacon',
        count: incidents.filter((i) => i.detectionType.toLowerCase().includes('c2')).length,
        tone: 'coral' as const,
      },
      {
        label: 'Credential / Brute Force',
        count: incidents.filter((i) => i.detectionType.toLowerCase().includes('brute') || i.detectionType.toLowerCase().includes('probe')).length,
        tone: 'amber' as const,
      },
      {
        label: 'Telemetry Drift / Flood',
        count: incidents.filter((i) => i.detectionType.toLowerCase().includes('cusum') || i.detectionType.toLowerCase().includes('burst')).length,
        tone: 'mint' as const,
      },
      {
        label: 'Lateral & DNS Abuse',
        count: incidents.filter((i) => i.detectionType.toLowerCase().includes('scan') || i.detectionType.toLowerCase().includes('dns')).length,
        tone: 'amber' as const,
      },
    ];

    return {
      enabledCount,
      totalControls,
      score,
      tier3Count,
      tier3InUse,
      tier2Count,
      tier1Count,
      vulnCategories,
    };
  }, [devices, incidents, safetyControls]);

  const handlePauseNow = () => {
    const breakerCtrl = safetyControls.find((c) => c.id === 'circuit-breaker');
    if (breakerCtrl && !breakerCtrl.enabled) {
      toggleSafetyControl('circuit-breaker');
    }
    const nowIso = new Date().toISOString();
    const needed = Math.max(
      1,
      circuitBreaker.threshold - circuitBreaker.containmentCountInWindow,
    );
    for (let i = 0; i < needed; i += 1) {
      recordContainmentForBreaker(nowIso);
    }
    addSafetyEvent({
      id: `SAF-${Math.floor(400 + Math.random() * 599)}`,
      timestamp: nowIso,
      deviceId: 'SYSTEM',
      deviceName: 'Circuit Breaker',
      tier: 3,
      controlTriggered: 'Manual Automation Pause',
      attemptedAction: 'Pause Automated Containment',
      outcome: 'paused',
      message: 'Analyst manually paused automated containment via Safety Centre.',
    });
    addToast({
      title: 'Automation Paused',
      message: 'Circuit breaker tripped — all containment now requires human approval.',
      variant: 'warning',
      simulated: true,
    });
  };

  const handleRearm = () => {
    resetCircuitBreaker();
    addToast({
      title: 'Automation Re-armed',
      message: 'Circuit breaker reset; automated safety-gated containment resumed.',
      variant: 'success',
      simulated: true,
    });
  };

  const isTripped = circuitBreaker.status === 'tripped';
  const segments = Array.from({ length: circuitBreaker.threshold }, (_, i) => i);
  const ringRadius = 42;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - safetyMetrics.score / 100);

  if (safetyControls.length === 0) {
    return <LoadingState label="Loading clinical safety policy gates..." />;
  }

  return (
    <div className="flex flex-1 flex-col gap-5">
      <PageHeader
        className="mb-0"
        eyebrow="THE RULES THAT PROTECT PATIENTS"
        title="Safety is not a setting you forget."
        subtitle="Patient-critical Tier 3 locks, in-use procedure safeguards, and automated circuit breakers govern every containment move."
      />

      {/* Row 1: Safety Score Ring & Compliance (5 cols) + Guard Toggles (7 cols) */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-stretch">
        {/* LEFT (5 cols): Safety Score Ring + Checklist Progress + Compliance */}
        <div className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-6 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-label text-tg-textMuted">CLINICAL SAFETY SCORE</span>
            <StatusBadge tone={safetyMetrics.score === 100 ? 'mint' : 'amber'} dot>
              {safetyMetrics.enabledCount}/{safetyMetrics.totalControls} Guardrails Armed
            </StatusBadge>
          </div>

          <div className="my-5 flex items-center gap-6">
            {/* SVG Safety Score Ring */}
            <div className="relative h-28 w-28 shrink-0">
              <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-label="Safety Score Ring">
                <circle
                  cx="50"
                  cy="50"
                  r={ringRadius}
                  fill="none"
                  stroke="#1E2623"
                  strokeWidth="8"
                />
                <circle
                  cx="50"
                  cy="50"
                  r={ringRadius}
                  fill="none"
                  stroke={safetyMetrics.score >= 80 ? '#7CF2C0' : '#F2B84B'}
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringDashOffset}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display text-[26px] font-medium leading-none text-tg-text tabular-nums">
                  {safetyMetrics.score}%
                </span>
                <span className="font-mono text-[9px] uppercase text-tg-textMuted">READY</span>
              </div>
            </div>

            <div className="min-w-0 flex-1 space-y-2.5">
              <div>
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-medium text-tg-text">Guardrail Checklist</span>
                  <span className="font-mono text-[11px] text-tg-mint">
                    {safetyMetrics.enabledCount} of {safetyMetrics.totalControls}
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-tg-bg">
                  <div
                    className="h-full rounded-full bg-tg-mint transition-all"
                    style={{ width: `${safetyMetrics.score}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="rounded-inner border border-tg-border bg-tg-surface2/60 px-2.5 py-1.5">
                  <span className="text-tg-textMuted">Tier 3 Locked:</span>{' '}
                  <span className="font-mono font-semibold text-tg-mint">
                    {safetyMetrics.tier3InUse} active
                  </span>
                </div>
                <div className="rounded-inner border border-tg-border bg-tg-surface2/60 px-2.5 py-1.5">
                  <span className="text-tg-textMuted">Fleet Covered:</span>{' '}
                  <span className="font-mono font-semibold text-tg-text">{devices.length}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-2 border-t border-tg-border pt-4">
            <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-tg-textMuted">
              COMPLIANCE & CLINICAL STANDARDS
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              {[
                'IEC 80001-1 Tiering',
                'HIPAA Telemetry Audit',
                'Zero Auto-Drop Tier 3',
                'Reversible ACL Policy',
              ].map((item) => (
                <div
                  key={item}
                  className="flex items-center gap-1.5 rounded-inner border border-tg-border bg-tg-surface2/50 px-2.5 py-1.5 text-tg-textSecondary"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-tg-mint" />
                  <span className="truncate">{item}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* RIGHT (7 cols): Guard Toggles */}
        <div className="flex flex-col divide-y divide-tg-border overflow-hidden rounded-card border border-tg-border bg-tg-surface lg:col-span-7">
          {safetyControls.map((ctrl) => (
            <div
              key={ctrl.id}
              className="flex flex-1 items-center justify-between gap-4 px-6 py-4"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[14px] font-semibold text-tg-text">{ctrl.name}</span>
                  <span className="rounded-full border border-tg-border bg-tg-surface2 px-2 py-0.5 font-mono text-[9px] text-tg-mint">
                    {ctrl.statusText}
                  </span>
                </div>
                <p className="mt-1 text-[12px] text-tg-textSecondary">{ctrl.description}</p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={ctrl.enabled}
                aria-label={`Toggle ${ctrl.name}`}
                onClick={() => toggleSafetyControl(ctrl.id)}
                className={cn(
                  'relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors',
                  ctrl.enabled
                    ? 'border-tg-mint bg-tg-mint'
                    : 'border-tg-borderStrong bg-tg-surface2',
                )}
              >
                <span
                  className={cn(
                    'inline-block h-5 w-5 transform rounded-full transition-transform',
                    ctrl.enabled
                      ? 'translate-x-6 bg-tg-bg'
                      : 'translate-x-1 bg-tg-textMuted',
                  )}
                />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Row 2: 3 Equal Bottom Columns (Circuit Breaker | Tier & Threat Categories | Recent Safety Log) */}
      <section className="grid flex-1 grid-cols-1 gap-5 lg:grid-cols-12 lg:items-stretch">
        {/* Col 1 (4 cols): Circuit Breaker */}
        <div className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-5 lg:col-span-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-label text-tg-textMuted">CIRCUIT BREAKER</span>
              <StatusBadge tone={isTripped ? 'coral' : 'mint'} dot>
                {isTripped ? 'Automation paused' : 'Armed'}
              </StatusBadge>
            </div>

            <div className="flex items-baseline gap-2.5">
              <span
                className={cn(
                  'font-display text-[40px] font-medium leading-none',
                  isTripped ? 'text-tg-coral' : 'text-tg-text',
                )}
              >
                <CountUp value={circuitBreaker.containmentCountInWindow} />
              </span>
              <span className="font-display text-[20px] text-tg-textSecondary">
                of {circuitBreaker.threshold} actions / {circuitBreaker.windowMinutes}m
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {segments.map((idx) => {
                const filled = idx < circuitBreaker.containmentCountInWindow;
                return (
                  <div
                    key={idx}
                    className={cn(
                      'h-2.5 rounded-full transition-colors',
                      filled
                        ? isTripped
                          ? 'bg-tg-coral'
                          : 'bg-tg-amber'
                        : 'border border-tg-border bg-tg-surface2',
                    )}
                  />
                );
              })}
            </div>

            <p className="text-[12px] leading-[19px] text-tg-textSecondary">
              {isTripped
                ? `Automated containment paused: ${
                    circuitBreaker.pauseReason ??
                    `${circuitBreaker.threshold} actions within ${circuitBreaker.windowMinutes} min.`
                  }`
                : 'Automation stays live while under the limit. Past it, everything waits for a human analyst.'}
            </p>
          </div>

          <div className="mt-4 border-t border-tg-border pt-4">
            {isTripped ? (
              <button
                type="button"
                onClick={handleRearm}
                className="inline-flex h-10 w-full items-center justify-center rounded-full bg-tg-mint px-5 text-[12px] font-semibold text-tg-bg hover:opacity-90"
              >
                Re-arm automation
              </button>
            ) : (
              <button
                type="button"
                onClick={handlePauseNow}
                className="inline-flex h-10 w-full items-center justify-center rounded-full border border-tg-borderStrong bg-tg-surface2 px-5 text-[12px] font-medium text-tg-text hover:border-tg-amber hover:text-tg-amber"
              >
                Pause automation now
              </button>
            )}
          </div>
        </div>

        {/* Col 2 (4 cols): Vulnerability Categories & Tier Coverage */}
        <div className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-5 lg:col-span-4">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-mono-label text-tg-textMuted">
                <Lock className="h-3.5 w-3.5 text-tg-amber" />
                THREAT & TIER COVERAGE
              </span>
              <span className="font-mono text-[10px] text-tg-mint">POLICY ENFORCED</span>
            </div>

            <div className="mb-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-inner border border-tg-coral/30 bg-tg-coral/10 p-2.5">
                <div className="font-mono text-[9px] text-tg-coral">TIER 3</div>
                <div className="mt-0.5 font-display text-[20px] font-medium text-tg-text">
                  {safetyMetrics.tier3Count}
                </div>
                <div className="font-mono text-[9px] text-tg-textMuted">Auto ≤ L2</div>
              </div>
              <div className="rounded-inner border border-tg-amber/30 bg-tg-amber/10 p-2.5">
                <div className="font-mono text-[9px] text-tg-amber">TIER 2</div>
                <div className="mt-0.5 font-display text-[20px] font-medium text-tg-text">
                  {safetyMetrics.tier2Count}
                </div>
                <div className="font-mono text-[9px] text-tg-textMuted">Auto ≤ L3</div>
              </div>
              <div className="rounded-inner border border-tg-border bg-tg-surface2 p-2.5">
                <div className="font-mono text-[9px] text-tg-textSecondary">TIER 1</div>
                <div className="mt-0.5 font-display text-[20px] font-medium text-tg-text">
                  {safetyMetrics.tier1Count}
                </div>
                <div className="font-mono text-[9px] text-tg-textMuted">Auto ≤ L4</div>
              </div>
            </div>

            <div className="space-y-2">
              {safetyMetrics.vulnCategories.map((cat) => (
                <div
                  key={cat.label}
                  className="flex items-center justify-between rounded-inner border border-tg-border bg-tg-surface2/60 px-3 py-2 text-[12px]"
                >
                  <span className="text-tg-textSecondary">{cat.label}</span>
                  <StatusBadge tone={cat.tone}>{cat.count} incidents</StatusBadge>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-3 font-mono text-[10px] text-tg-textMuted">
            Automatic L5 Full Isolation permanently disabled for Tier 3
          </div>
        </div>

        {/* Col 3 (4 cols): Recent Safety Guardrail Log */}
        <div className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-5 lg:col-span-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-mono-label text-tg-textMuted">
              <ShieldAlert className="h-3.5 w-3.5 text-tg-coral" />
              RECENT SAFETY GUARDRAIL LOG
            </span>
            <span className="font-mono text-[10px] text-tg-textSecondary">
              {safetyEvents.length} EVENTS
            </span>
          </div>

          <div className="flex flex-1 min-h-0 flex-col overflow-y-auto rounded-inner border border-tg-border bg-tg-bg/40">
            {safetyEvents.length === 0 ? (
              <div className="flex flex-1 items-center justify-center p-6">
                <EmptyState
                  title="No guardrail interventions"
                  description="Safety gate blocks and verification checks will appear here."
                />
              </div>
            ) : (
              <div className="divide-y divide-tg-border">
                {safetyEvents.map((evt) => (
                  <div
                    key={evt.id}
                    className="flex items-start justify-between gap-3 px-3.5 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[12px] font-semibold text-tg-text">
                          {evt.deviceName} · {evt.controlTriggered}
                        </span>
                        <span className="font-mono text-[10px] text-tg-textMuted">
                          {formatRelativeTime(evt.timestamp)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] leading-[16px] text-tg-textSecondary">
                        {evt.message}
                      </p>
                    </div>
                    <StatusBadge
                      tone={evt.outcome === 'blocked' || evt.outcome === 'paused' ? 'amber' : 'mint'}
                    >
                      {evt.outcome}
                    </StatusBadge>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-tg-border pt-2.5 font-mono text-[10px] text-tg-textMuted">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-tg-mint" />
              REAL-TIME GATEKEEPER FEED
            </span>
            <span>AUDIT LINKED</span>
          </div>
        </div>
      </section>
    </div>
  );
}
