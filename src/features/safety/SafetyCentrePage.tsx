import { StatusBadge } from '@/components/common/StatusBadge';
import { CountUp } from '@/components/common/CountUp';
import { PageHeader } from '@/components/layout/PageHeader';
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

  return (
    <div className="space-y-6">
      <PageHeader
        className="mb-0"
        eyebrow="THE RULES THAT PROTECT PATIENTS"
        title="Safety is not a setting you forget."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* LEFT: Guard Toggles */}
        <section className="lg:col-span-6 divide-y divide-tg-border overflow-hidden rounded-card border border-tg-border bg-tg-surface">
          {safetyControls.map((ctrl) => (
            <div
              key={ctrl.id}
              className="flex items-center justify-between gap-4 px-6 py-5"
            >
              <div className="min-w-0">
                <div className="text-[15px] font-semibold text-tg-text">{ctrl.name}</div>
                <p className="mt-1 text-[13px] text-tg-textSecondary">{ctrl.description}</p>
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
        </section>

        {/* RIGHT: Circuit Breaker Meter */}
        <section className="lg:col-span-6 rounded-card border border-tg-border bg-tg-surface p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-label text-tg-textMuted">CIRCUIT BREAKER</span>
            <StatusBadge tone={isTripped ? 'coral' : 'mint'} dot>
              {isTripped ? 'Automation paused' : 'Armed'}
            </StatusBadge>
          </div>

          <div className="flex items-baseline gap-2.5">
            <span
              className={cn(
                'font-display text-[44px] font-medium leading-none',
                isTripped ? 'text-tg-coral' : 'text-tg-text',
              )}
            >
              <CountUp value={circuitBreaker.containmentCountInWindow} />
            </span>
            <span className="font-display text-[22px] text-tg-textSecondary">
              of {circuitBreaker.threshold} actions
            </span>
          </div>

          {/* 3-Segment Meter */}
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
                      : 'bg-tg-surface2 border border-tg-border',
                  )}
                />
              );
            })}
          </div>

          <p className="text-[13px] leading-[20px] text-tg-textSecondary">
            {isTripped
              ? `Automated containment paused: ${
                  circuitBreaker.pauseReason ??
                  `${circuitBreaker.threshold} actions within ${circuitBreaker.windowMinutes} min.`
                }`
              : 'Automation stays live while under the limit. Past it, everything waits for a human.'}
          </p>

          <div className="pt-1">
            {isTripped ? (
              <button
                type="button"
                onClick={handleRearm}
                className="inline-flex h-10 items-center justify-center rounded-full bg-tg-mint px-5 text-[13px] font-semibold text-tg-bg hover:opacity-90"
              >
                Re-arm automation
              </button>
            ) : (
              <button
                type="button"
                onClick={handlePauseNow}
                className="inline-flex h-10 items-center justify-center rounded-full border border-tg-borderStrong bg-tg-surface2 px-5 text-[13px] font-medium text-tg-text hover:border-tg-amber hover:text-tg-amber"
              >
                Pause automation now
              </button>
            )}
          </div>
        </section>
      </div>

      {/* Recent Safety Events */}
      <section className="space-y-3">
        <div className="font-mono-label text-tg-textMuted">RECENT SAFETY GUARDRAIL LOG</div>
        <div className="divide-y divide-tg-border overflow-hidden rounded-card border border-tg-border bg-tg-surface">
          {safetyEvents.map((evt) => (
            <div
              key={evt.id}
              className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[13px] font-semibold text-tg-text">
                    {evt.deviceName} · {evt.controlTriggered}
                  </span>
                  <span className="font-mono text-[11px] text-tg-textMuted">
                    {formatRelativeTime(evt.timestamp)}
                  </span>
                </div>
                <p className="mt-0.5 text-[12px] text-tg-textSecondary">{evt.message}</p>
              </div>
              <StatusBadge
                tone={
                  evt.outcome === 'blocked' || evt.outcome === 'paused' ? 'amber' : 'mint'
                }
              >
                {evt.outcome}
              </StatusBadge>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
