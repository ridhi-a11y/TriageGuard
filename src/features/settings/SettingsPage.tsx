import {
  Bell,
  Check,
  Copy,
  Globe,
  Key,
  Plug,
  RotateCcw,
  Shield,
  Sliders,
  UserCheck,
} from 'lucide-react';
import { useState } from 'react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { PageHeader } from '@/components/layout/PageHeader';
import { useSimulation } from '@/hooks/useSimulation';
import { DATA_MODE } from '@/services/api';
import { useAuthStore } from '@/store/authStore';
import { useSystemStore } from '@/store/systemStore';
import { APP_CONFIG } from '@/utils/constants';
import { cn } from '@/utils/formatters';

type SectionKey = 'all' | 'scoring' | 'environment' | 'notifications' | 'integrations' | 'sessions';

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

const MENU_ITEMS: Array<{ key: SectionKey; label: string; icon: typeof Sliders }> = [
  { key: 'all', label: 'All Settings', icon: Sliders },
  { key: 'scoring', label: 'Risk Scoring', icon: Shield },
  { key: 'environment', label: 'Environment & Site', icon: Globe },
  { key: 'notifications', label: 'Notifications', icon: Bell },
  { key: 'integrations', label: 'Integrations & Keys', icon: Plug },
  { key: 'sessions', label: 'Session History', icon: UserCheck },
];

const INTEGRATIONS = [
  { name: 'Core Switch Passive TAP', detail: 'SPAN mirror VLAN 10 / 20 / 30', status: 'Connected' },
  { name: 'Hospital PACS / DICOM Listener', detail: '10.24.0.15:104 · Allowlist verified', status: 'Synced' },
  { name: 'Switch ACL Adapter', detail: 'L1–L5 simulated enforcement engine', status: 'Armed' },
  { name: 'Threat-Intel C2 Feed', detail: 'Tor exit & known malware sinkholes', status: 'Live' },
];

const API_KEYS = [
  { id: 'key-1', label: 'Passive Sensor Ingest', masked: 'tg_live_tap_94f2••••••81c4', scope: 'read:telemetry' },
  { id: 'key-2', label: 'SIEM Audit Exporter', masked: 'tg_siem_exp_31a8••••••09b2', scope: 'read:audit' },
  { id: 'key-3', label: 'Switch ACL Playbook Token', masked: 'tg_acl_exec_77c0••••••44e1', scope: 'exec:l0-l4' },
];

export function SettingsPage() {
  const selectedHospital = useSystemStore((s) => s.selectedHospital);
  const setHospital = useSystemStore((s) => s.setHospital);
  const environmentMode = useSystemStore((s) => s.environmentMode);
  const setEnvironmentMode = useSystemStore((s) => s.setEnvironmentMode);
  const wsStatus = useSystemStore((s) => s.wsStatus);
  const settings = useSystemStore((s) => s.settings);
  const updateSettings = useSystemStore((s) => s.updateSettings);
  const addToast = useSystemStore((s) => s.addToast);
  const user = useAuthStore((s) => s.user);
  const { resetAllSimulation } = useSimulation();

  const [activeSection, setActiveSection] = useState<SectionKey>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const showCard = (key: Exclude<SectionKey, 'all'>) =>
    activeSection === 'all' || activeSection === key;

  const handleCopyKey = (id: string, masked: string) => {
    setCopiedId(id);
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(masked).catch(() => undefined);
    }
    addToast({
      title: 'Token Reference Copied',
      message: `Masked identifier ${masked} copied to clipboard.`,
      variant: 'info',
    });
    window.setTimeout(() => setCopiedId(null), 1600);
  };

  return (
    <div className="flex flex-1 flex-col gap-5">
      <PageHeader
        className="mb-0"
        eyebrow="WORKSPACE CONFIGURATION & INTEGRATIONS"
        title="Settings"
        subtitle="Manage risk scoring thresholds, hospital site environment, connected clinical integrations, API tokens, and operator sessions."
      />

      <div className="grid flex-1 grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* LEFT STICKY MENU (3 cols) */}
        <aside className="space-y-4 lg:sticky lg:top-20 lg:col-span-3">
          <nav
            aria-label="Settings sections"
            className="rounded-card border border-tg-border bg-tg-surface p-3 space-y-1"
          >
            <div className="px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-tg-textMuted">
              CATEGORIES
            </div>
            {MENU_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveSection(item.key)}
                  className={cn(
                    'flex w-full items-center gap-2.5 rounded-inner border px-3 py-2.5 text-left text-[13px] font-medium transition-colors',
                    active
                      ? 'border-tg-mint/60 bg-tg-mint/10 text-tg-mint'
                      : 'border-transparent text-tg-textSecondary hover:bg-tg-surface2 hover:text-tg-text',
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Operator Profile Summary */}
          <div className="rounded-card border border-tg-border bg-tg-surface p-4 space-y-2">
            <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-tg-textMuted">
              SIGNED-IN OPERATOR
            </div>
            <div className="text-[14px] font-semibold text-tg-text">
              {user?.name ?? APP_CONFIG.analyst.name}
            </div>
            <div className="font-mono text-[11px] text-tg-textSecondary">
              {user?.email ?? APP_CONFIG.analyst.email}
            </div>
            <div className="pt-1 flex items-center justify-between border-t border-tg-border text-[11px]">
              <span className="text-tg-textMuted">Active Site</span>
              <span className="font-medium text-tg-mint">{selectedHospital}</span>
            </div>
          </div>
        </aside>

        {/* RIGHT 2-COLUMN CARD GRID (9 cols) */}
        <div className="grid grid-cols-1 gap-5 auto-rows-fr md:grid-cols-2 lg:col-span-9 lg:items-stretch">
          {/* Card 1: SCORING */}
          {showCard('scoring') && (
            <section className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-5">
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <span className="font-mono-label text-tg-textMuted">RISK SCORING & THRESHOLDS</span>
                  <StatusBadge tone="mint">CALIBRATED</StatusBadge>
                </div>

                <div className="divide-y divide-tg-border">
                  <div className="flex items-center justify-between gap-4 py-3">
                    <div>
                      <div className="text-[13px] font-semibold text-tg-text">Incident threshold</div>
                      <div className="text-[11px] text-tg-textSecondary">Score that opens an incident</div>
                    </div>
                    <span className="rounded-full border border-tg-borderStrong bg-tg-surface2 px-3 py-1 font-mono text-[12px] text-tg-coral">
                      {APP_CONFIG.incidentThreshold}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-4 py-3">
                    <div>
                      <div className="text-[13px] font-semibold text-tg-text">Maximum score</div>
                      <div className="text-[11px] text-tg-textSecondary">Cap on accumulated risk</div>
                    </div>
                    <span className="rounded-full border border-tg-borderStrong bg-tg-surface2 px-3 py-1 font-mono text-[12px] text-tg-text">
                      {APP_CONFIG.maxRiskScore}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-4 py-3">
                    <div>
                      <div className="text-[13px] font-semibold text-tg-text">Decay half-life</div>
                      <div className="text-[11px] text-tg-textSecondary">How fast historical events fade</div>
                    </div>
                    <span className="rounded-full border border-tg-borderStrong bg-tg-surface2 px-3 py-1 font-mono text-[12px] text-tg-text">
                      30 min
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-4 py-3">
                    <div>
                      <div className="text-[13px] font-semibold text-tg-text">Circuit breaker window</div>
                      <div className="text-[11px] text-tg-textSecondary">Auto-pause limit across wards</div>
                    </div>
                    <span className="rounded-full border border-tg-borderStrong bg-tg-surface2 px-3 py-1 font-mono text-[12px] text-tg-amber">
                      {APP_CONFIG.circuitBreakerThreshold} / {APP_CONFIG.circuitBreakerWindowMinutes}m
                    </span>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Card 2: ENVIRONMENT */}
          {showCard('environment') && (
            <section className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-5">
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <span className="font-mono-label text-tg-textMuted">ENVIRONMENT & HOSPITAL SITE</span>
                  <StatusBadge tone={environmentMode === 'shadow' ? 'amber' : 'mint'}>
                    {environmentMode === 'shadow' ? 'SHADOW' : 'SIMULATION'}
                  </StatusBadge>
                </div>

                <div className="divide-y divide-tg-border">
                  <div className="flex items-center justify-between gap-4 py-3">
                    <div>
                      <div className="text-[13px] font-semibold text-tg-text">Hospital</div>
                      <div className="text-[11px] text-tg-textSecondary">Active clinical site</div>
                    </div>
                    <select
                      aria-label="Active hospital site"
                      value={selectedHospital}
                      onChange={(e) => setHospital(e.target.value)}
                      className="h-9 max-w-[200px] rounded-full border border-tg-borderStrong bg-tg-surface2 px-3.5 font-mono text-[11px] text-tg-text focus:border-tg-mint focus:outline-none"
                    >
                      {APP_CONFIG.hospitals.map((h) => (
                        <option key={h} value={h} className="bg-tg-surface text-tg-text">
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center justify-between gap-4 py-3">
                    <div>
                      <div className="text-[13px] font-semibold text-tg-text">Telemetry mode</div>
                      <div className="text-[11px] text-tg-textSecondary">Data adapter & stream status</div>
                    </div>
                    <span className="rounded-full border border-tg-borderStrong bg-tg-surface2 px-3 py-1 font-mono text-[11px] text-tg-mint">
                      {DATA_MODE} · {wsStatus}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-4 py-3">
                    <div>
                      <div className="text-[13px] font-semibold text-tg-text">Shadow mode</div>
                      <div className="text-[11px] text-tg-textSecondary">
                        Recommend actions without modifying simulated state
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
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-tg-border pt-3">
                <span className="text-[11px] text-tg-textSecondary">
                  Restore baseline devices & audit chain
                </span>
                <button
                  type="button"
                  onClick={() => void resetAllSimulation()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-tg-borderStrong bg-tg-surface2 px-4 text-[12px] font-medium text-tg-amber hover:border-tg-amber"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset simulation
                </button>
              </div>
            </section>
          )}

          {/* Card 3: NOTIFICATIONS & CHANNELS */}
          {showCard('notifications') && (
            <section className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-5">
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <span className="font-mono-label text-tg-textMuted">NOTIFICATIONS & CHANNELS</span>
                  <StatusBadge tone="mint">3 CHANNELS</StatusBadge>
                </div>

                <div className="divide-y divide-tg-border">
                  <div className="flex items-center justify-between gap-4 py-3">
                    <div>
                      <div className="text-[13px] font-semibold text-tg-text">Notify on critical</div>
                      <div className="text-[11px] text-tg-textSecondary">Alert on-call SOC analyst</div>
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

                  <div className="flex items-center justify-between gap-4 py-3">
                    <div>
                      <div className="text-[13px] font-semibold text-tg-text">Notify on safety blocks</div>
                      <div className="text-[11px] text-tg-textSecondary">
                        Surface In-Use & Tier 3 refusals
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

                  <div className="flex items-center justify-between gap-4 py-3">
                    <div>
                      <div className="text-[13px] font-semibold text-tg-text">
                        Notify on circuit breaker
                      </div>
                      <div className="text-[11px] text-tg-textSecondary">
                        Warn immediately when automation pauses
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
              </div>

              <div className="mt-3 flex flex-wrap gap-2 border-t border-tg-border pt-3 font-mono text-[10px] text-tg-textSecondary">
                <span className="rounded-full border border-tg-border bg-tg-surface2 px-2.5 py-1 text-tg-mint">
                  PagerDuty · Active
                </span>
                <span className="rounded-full border border-tg-border bg-tg-surface2 px-2.5 py-1">
                  Syslog SIEM · Active
                </span>
                <span className="rounded-full border border-tg-border bg-tg-surface2 px-2.5 py-1">
                  SOC Email · Active
                </span>
              </div>
            </section>
          )}

          {/* Card 4: CONNECTED INTEGRATIONS */}
          {showCard('integrations') && (
            <section className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-5">
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <span className="font-mono-label text-tg-textMuted">CONNECTED INTEGRATIONS</span>
                  <StatusBadge tone="mint">4 HEALTHY</StatusBadge>
                </div>

                <div className="space-y-2.5">
                  {INTEGRATIONS.map((intg) => (
                    <div
                      key={intg.name}
                      className="flex items-center justify-between gap-3 rounded-inner border border-tg-border bg-tg-surface2/60 px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-[13px] font-semibold text-tg-text">
                          {intg.name}
                        </div>
                        <div className="truncate text-[11px] text-tg-textSecondary">
                          {intg.detail}
                        </div>
                      </div>
                      <StatusBadge tone="mint" dot>
                        {intg.status}
                      </StatusBadge>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* Card 5: API KEYS & SENSOR TOKENS */}
          {showCard('integrations') && (
            <section className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-5">
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-mono-label text-tg-textMuted">
                    <Key className="h-3.5 w-3.5 text-tg-mint" />
                    API KEYS & SENSOR TOKENS
                  </span>
                  <span className="font-mono text-[10px] text-tg-textMuted">SCOPED READ/EXEC</span>
                </div>

                <div className="space-y-2.5">
                  {API_KEYS.map((token) => (
                    <div
                      key={token.id}
                      className="flex items-center justify-between gap-3 rounded-inner border border-tg-border bg-tg-surface2/60 px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[12px] font-semibold text-tg-text">
                            {token.label}
                          </span>
                          <span className="rounded-full border border-tg-border px-2 py-0.5 font-mono text-[9px] text-tg-textMuted">
                            {token.scope}
                          </span>
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-tg-mint">
                          {token.masked}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleCopyKey(token.id, token.masked)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-full border border-tg-borderStrong bg-tg-bg px-3 font-mono text-[10px] text-tg-textSecondary hover:border-tg-mint hover:text-tg-mint"
                      >
                        {copiedId === token.id ? (
                          <>
                            <Check className="h-3 w-3 text-tg-mint" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            Copy
                          </>
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* Card 6: SESSION & LOGIN HISTORY */}
          {showCard('sessions') && (
            <section className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-5">
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <span className="font-mono-label text-tg-textMuted">SESSION & LOGIN HISTORY</span>
                  <StatusBadge tone="mint" dot>
                    Active Session
                  </StatusBadge>
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-3 rounded-inner border border-tg-mint/35 bg-tg-mint/10 px-3.5 py-2.5">
                    <div>
                      <div className="text-[13px] font-semibold text-tg-text">
                        {user?.name ?? APP_CONFIG.analyst.name} · Current Browser
                      </div>
                      <div className="font-mono text-[11px] text-tg-textSecondary">
                        {selectedHospital} · Just now
                      </div>
                    </div>
                    <StatusBadge tone="mint">LIVE</StatusBadge>
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded-inner border border-tg-border bg-tg-surface2/50 px-3.5 py-2.5">
                    <div>
                      <div className="text-[12px] font-medium text-tg-text">
                        Ankit Verma · SOC Shift Handover
                      </div>
                      <div className="font-mono text-[10px] text-tg-textMuted">
                        CityCare Hospital · 2h ago
                      </div>
                    </div>
                    <StatusBadge tone="neutral">Signed out</StatusBadge>
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded-inner border border-tg-border bg-tg-surface2/50 px-3.5 py-2.5">
                    <div>
                      <div className="text-[12px] font-medium text-tg-text">
                        Shubhi Nair · Clinical Audit Check
                      </div>
                      <div className="font-mono text-[10px] text-tg-textMuted">
                        CityCare Trauma & ICU Wing · 6h ago
                      </div>
                    </div>
                    <StatusBadge tone="neutral">Signed out</StatusBadge>
                  </div>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
