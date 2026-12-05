import { RotateCcw } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { useSimulation } from '@/hooks/useSimulation';
import { DATA_MODE } from '@/services/api';
import { useSystemStore } from '@/store/systemStore';
import { APP_CONFIG } from '@/utils/constants';
import { cn } from '@/utils/formatters';

function PillSwitch({
  checked,
  label,
  onToggle,
}: {
  checked: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className={cn(
        'relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors',
        checked ? 'border-tg-mint bg-tg-mint' : 'border-tg-borderStrong bg-tg-surface2',
      )}
    >
      <span
        className={cn(
          'inline-block h-5 w-5 transform rounded-full transition-transform',
          checked ? 'translate-x-6 bg-tg-bg' : 'translate-x-1 bg-tg-textMuted',
        )}
      />
    </button>
  );
}

export function SettingsPage() {
  const selectedHospital = useSystemStore((s) => s.selectedHospital);
  const setHospital = useSystemStore((s) => s.setHospital);
  const environmentMode = useSystemStore((s) => s.environmentMode);
  const setEnvironmentMode = useSystemStore((s) => s.setEnvironmentMode);
  const wsStatus = useSystemStore((s) => s.wsStatus);
  const settings = useSystemStore((s) => s.settings);
  const updateSettings = useSystemStore((s) => s.updateSettings);
  const { resetAllSimulation } = useSimulation();

  return (
    <div className="max-w-2xl space-y-7">
      <PageHeader className="mb-0" eyebrow="WORKSPACE" title="Settings" />

      {/* SCORING */}
      <section className="space-y-2.5">
        <div className="font-mono-label text-tg-textMuted">SCORING</div>
        <div className="divide-y divide-tg-border overflow-hidden rounded-card border border-tg-border bg-tg-surface">
          <div className="flex items-center justify-between gap-4 px-5 py-4">
            <div>
              <div className="text-[14px] font-semibold text-tg-text">Incident threshold</div>
              <div className="text-[12px] text-tg-textSecondary">Score that opens an incident</div>
            </div>
            <span className="rounded-full border border-tg-borderStrong bg-tg-surface2 px-3.5 py-1.5 font-mono text-[12px] text-tg-text">
              {APP_CONFIG.incidentThreshold}
            </span>
          </div>

          <div className="flex items-center justify-between gap-4 px-5 py-4">
            <div>
              <div className="text-[14px] font-semibold text-tg-text">Maximum score</div>
              <div className="text-[12px] text-tg-textSecondary">Cap on accumulated risk</div>
            </div>
            <span className="rounded-full border border-tg-borderStrong bg-tg-surface2 px-3.5 py-1.5 font-mono text-[12px] text-tg-text">
              {APP_CONFIG.maxRiskScore}
            </span>
          </div>

          <div className="flex items-center justify-between gap-4 px-5 py-4">
            <div>
              <div className="text-[14px] font-semibold text-tg-text">Decay half-life</div>
              <div className="text-[12px] text-tg-textSecondary">How fast old events fade</div>
            </div>
            <span className="rounded-full border border-tg-borderStrong bg-tg-surface2 px-3.5 py-1.5 font-mono text-[12px] text-tg-text">
              30 min
            </span>
          </div>
        </div>
      </section>

      {/* ENVIRONMENT */}
      <section className="space-y-2.5">
        <div className="font-mono-label text-tg-textMuted">ENVIRONMENT</div>
        <div className="divide-y divide-tg-border overflow-hidden rounded-card border border-tg-border bg-tg-surface">
          <div className="flex items-center justify-between gap-4 px-5 py-4">
            <div>
              <div className="text-[14px] font-semibold text-tg-text">Hospital</div>
              <div className="text-[12px] text-tg-textSecondary">Active site</div>
            </div>
            <select
              aria-label="Active hospital site"
              value={selectedHospital}
              onChange={(e) => setHospital(e.target.value)}
              className="h-9 rounded-full border border-tg-borderStrong bg-tg-surface2 px-4 font-mono text-[12px] text-tg-text focus:border-tg-mint focus:outline-none"
            >
              {APP_CONFIG.hospitals.map((h) => (
                <option key={h} value={h} className="bg-tg-surface text-tg-text">
                  {h}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between gap-4 px-5 py-4">
            <div>
              <div className="text-[14px] font-semibold text-tg-text">Data mode</div>
              <div className="text-[12px] text-tg-textSecondary">Mock data or live API</div>
            </div>
            <span className="rounded-full border border-tg-borderStrong bg-tg-surface2 px-3.5 py-1.5 font-mono text-[12px] text-tg-text">
              {DATA_MODE}
            </span>
          </div>

          <div className="flex items-center justify-between gap-4 px-5 py-4">
            <div>
              <div className="text-[14px] font-semibold text-tg-text">WebSocket stream</div>
              <div className="text-[12px] text-tg-textSecondary">Telemetry stream status</div>
            </div>
            <span className="rounded-full border border-tg-borderStrong bg-tg-surface2 px-3.5 py-1.5 font-mono text-[12px] text-tg-mint">
              {wsStatus}
            </span>
          </div>

          <div className="flex items-center justify-between gap-4 px-5 py-4">
            <div>
              <div className="text-[14px] font-semibold text-tg-text">Shadow mode</div>
              <div className="text-[12px] text-tg-textSecondary">
                Recommend actions without modifying simulated network state
              </div>
            </div>
            <PillSwitch
              checked={environmentMode === 'shadow'}
              label="Toggle Shadow Mode"
              onToggle={() =>
                setEnvironmentMode(environmentMode === 'shadow' ? 'simulation' : 'shadow')
              }
            />
          </div>

          <div className="flex items-center justify-between gap-4 px-5 py-4">
            <div>
              <div className="text-[14px] font-semibold text-tg-text">Simulation state</div>
              <div className="text-[12px] text-tg-textSecondary">
                Restore baseline hospital devices, incidents, and audit chain
              </div>
            </div>
            <button
              type="button"
              onClick={() => void resetAllSimulation()}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-tg-borderStrong bg-tg-surface2 px-4 text-[12px] font-medium text-tg-amber hover:border-tg-amber"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset simulation
            </button>
          </div>
        </div>
      </section>

      {/* NOTIFICATIONS */}
      <section className="space-y-2.5">
        <div className="font-mono-label text-tg-textMuted">NOTIFICATIONS</div>
        <div className="divide-y divide-tg-border overflow-hidden rounded-card border border-tg-border bg-tg-surface">
          <div className="flex items-center justify-between gap-4 px-5 py-4">
            <div>
              <div className="text-[14px] font-semibold text-tg-text">Notify on critical</div>
              <div className="text-[12px] text-tg-textSecondary">Alert the on-call analyst</div>
            </div>
            <PillSwitch
              checked={settings.notifyCriticalIncidents}
              label="Notify on critical"
              onToggle={() =>
                updateSettings({
                  notifyCriticalIncidents: !settings.notifyCriticalIncidents,
                })
              }
            />
          </div>

          <div className="flex items-center justify-between gap-4 px-5 py-4">
            <div>
              <div className="text-[14px] font-semibold text-tg-text">Notify on safety blocks</div>
              <div className="text-[12px] text-tg-textSecondary">
                Surface In-Use & Tier 3 containment refusals
              </div>
            </div>
            <PillSwitch
              checked={settings.notifySafetyBlocks}
              label="Notify on safety blocks"
              onToggle={() =>
                updateSettings({
                  notifySafetyBlocks: !settings.notifySafetyBlocks,
                })
              }
            />
          </div>

          <div className="flex items-center justify-between gap-4 px-5 py-4">
            <div>
              <div className="text-[14px] font-semibold text-tg-text">
                Notify on circuit breaker
              </div>
              <div className="text-[12px] text-tg-textSecondary">
                Warn immediately when automated containment pauses
              </div>
            </div>
            <PillSwitch
              checked={settings.notifyCircuitBreaker}
              label="Notify on circuit breaker"
              onToggle={() =>
                updateSettings({
                  notifyCircuitBreaker: !settings.notifyCircuitBreaker,
                })
              }
            />
          </div>
        </div>
      </section>
    </div>
  );
}
