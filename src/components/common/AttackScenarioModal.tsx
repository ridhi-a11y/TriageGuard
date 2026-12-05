import { FlaskConical, Play, RotateCcw, X } from 'lucide-react';
import { useEffect } from 'react';
import { ATTACK_SCENARIOS, type AttackScenarioId } from '@/utils/constants';
import { cn } from '@/utils/formatters';
import { StatusBadge } from './StatusBadge';

interface AttackScenarioModalProps {
  open: boolean;
  onClose: () => void;
  onTriggerScenario: (id: AttackScenarioId) => Promise<void>;
  onResetSimulation: () => Promise<void>;
  activeScenario: AttackScenarioId | null;
}

export function AttackScenarioModal({
  open,
  onClose,
  onTriggerScenario,
  onResetSimulation,
  activeScenario,
}: AttackScenarioModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-tg-bg/80 p-4 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-[640px] rounded-card border border-tg-borderStrong bg-tg-surface p-6"
      >
        <div className="flex items-start justify-between gap-4 border-b border-tg-border pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full border border-tg-amber/35 bg-tg-amber/12 text-tg-amber">
              <FlaskConical className="h-4 w-4" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-[20px] font-medium text-tg-text">
                  Run Attack Scenario
                </h3>
                <StatusBadge tone="amber">Simulated Telemetry</StatusBadge>
              </div>
              <p className="mt-0.5 text-[12px] text-tg-textSecondary">
                Inject synthetic attack bursts to test Rules, CUSUM drift, Safety Gates, and Audit Chain.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-tg-border text-tg-textMuted hover:bg-tg-surface2 hover:text-tg-text"
            aria-label="Close scenario modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
          {ATTACK_SCENARIOS.map((scenario) => {
            const isActive = activeScenario === scenario.id;
            return (
              <div
                key={scenario.id}
                className={cn(
                  'flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-inner border p-4 transition-colors',
                  isActive
                    ? 'border-tg-coral/60 bg-tg-surface2'
                    : 'border-tg-border bg-tg-surface2/60 hover:border-tg-borderStrong',
                )}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13px] font-semibold text-tg-text">
                      {scenario.title}
                    </span>
                    <StatusBadge
                      tone={
                        scenario.severityLabel === 'critical'
                          ? 'coral'
                          : scenario.severityLabel === 'high'
                            ? 'amber'
                            : 'mint'
                      }
                    >
                      {scenario.severityLabel}
                    </StatusBadge>
                    <span className="font-mono text-[11px] text-tg-mint">
                      {scenario.targetDeviceName}
                    </span>
                  </div>
                  <p className="mt-1 text-[12px] text-tg-textSecondary">{scenario.subtitle}</p>
                  <p className="mt-1 text-[11px] text-tg-textMuted">
                    Expected: {scenario.expectedOutcome}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    await onTriggerScenario(scenario.id);
                    onClose();
                  }}
                  className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full bg-tg-coral px-4 text-[12px] font-semibold text-tg-bg hover:opacity-90"
                >
                  <Play className="h-3.5 w-3.5" />
                  Inject
                </button>
              </div>
            );
          })}
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-tg-border pt-4">
          <button
            type="button"
            onClick={async () => {
              await onResetSimulation();
              onClose();
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-tg-borderStrong bg-tg-surface2 px-4 text-[12px] font-medium text-tg-textSecondary hover:text-tg-text"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Simulation
          </button>

          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-full border border-tg-mint/60 bg-tg-mint/10 px-4 text-[12px] font-semibold text-tg-mint hover:bg-tg-mint/20"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
