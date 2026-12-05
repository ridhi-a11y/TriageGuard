import { ArrowLeft, RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ConfirmationDialog } from '@/components/common/ConfirmationDialog';
import { CountUp } from '@/components/common/CountUp';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/layout/PageHeader';
import { useSimulation } from '@/hooks/useSimulation';
import { useDeviceStore } from '@/store/deviceStore';
import { useIncidentStore } from '@/store/incidentStore';
import { useSystemStore } from '@/store/systemStore';
import type { ContainmentLevel } from '@/types/device';
import { APP_CONFIG, CONTAINMENT_LADDER, SAFETY_TIER_CONFIG } from '@/utils/constants';
import { cn, formatBytesPerMin } from '@/utils/formatters';
import { evaluateContainmentSafety } from '@/utils/riskCalculator';

export function DeviceDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const devices = useDeviceStore((s) => s.devices);
  const incidents = useIncidentStore((s) => s.incidents);
  const auditLogs = useSystemStore((s) => s.auditLogs);
  const safetyControls = useSystemStore((s) => s.safetyControls);
  const circuitBreaker = useSystemStore((s) => s.circuitBreaker);

  const { executeContainment, rollbackAuditRecord } = useSimulation();
  const [pendingLevel, setPendingLevel] = useState<ContainmentLevel | null>(null);

  const device = devices.find((d) => d.id === id);

  const rateSeries = useMemo(() => {
    if (!device) return [];
    const base = device.baselineReqPerMin;
    const curr = device.currentReqPerMin;
    const steps = [-25, -20, -15, -10, -5, 0];
    return steps.map((offset, idx) => {
      const ratio = idx < 3 ? 0.04 * idx : (idx - 2) / 3;
      const val = Math.round(base + (curr - base) * ratio);
      return {
        label: offset === 0 ? 'NOW' : `${offset}m`,
        requests: Math.max(0, val),
        baseline: base,
      };
    });
  }, [device]);

  if (!device) {
    return (
      <div className="rounded-card border border-tg-border bg-tg-surface p-8">
        <EmptyState
          title="Device not found"
          description={`No hospital endpoint matched identifier "${id ?? ''}".`}
          action={
            <Link
              to="/app/devices"
              className="inline-flex h-9 items-center gap-2 rounded-full border border-tg-mint/60 bg-tg-mint/10 px-4 text-[13px] font-semibold text-tg-mint hover:bg-tg-mint/20"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Ward Map
            </Link>
          }
        />
      </div>
    );
  }

  const deviceIncident = incidents.find(
    (inc) => inc.deviceId === device.id && inc.status !== 'resolved',
  );
  const latestContainmentLog = [...auditLogs]
    .reverse()
    .find(
      (log) =>
        log.deviceId === device.id &&
        log.status === 'success' &&
        log.reversible &&
        !log.rolledBackByActionId,
    );

  const tierCfg = SAFETY_TIER_CONFIG[device.safetyTier];
  const controlMap = {
    patientCriticalProtection:
      safetyControls.find((c) => c.id === 'patient-critical-protection')?.enabled ?? true,
    inUseDeviceLock:
      safetyControls.find((c) => c.id === 'in-use-device-lock')?.enabled ?? true,
    fullIsolationApproval:
      safetyControls.find((c) => c.id === 'full-isolation-approval')?.enabled ?? true,
    circuitBreakerTripped: circuitBreaker.status === 'tripped',
  };

  const confirmExecution = async () => {
    if (!pendingLevel) return;
    await executeContainment({
      deviceId: device.id,
      incidentId: deviceIncident?.id,
      level: pendingLevel,
      reason: `Containment ${pendingLevel} triggered from Device Details.`,
      performedBy: APP_CONFIG.analyst.name,
      overrideApproval: pendingLevel === 'L3' || pendingLevel === 'L4',
    });
    setPendingLevel(null);
  };

  const isElevatedRate = device.currentReqPerMin > device.baselineReqPerMin * 1.25;

  return (
    <div>
      <PageHeader
        breadcrumb={
          <Link
            to="/app/devices"
            className="inline-flex items-center gap-1.5 font-mono text-[11px] text-tg-textSecondary hover:text-tg-text"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Ward Map
          </Link>
        }
        eyebrow={`${device.department.toUpperCase()} · TIER ${device.safetyTier} · ${
          device.inUse ? 'IN USE' : 'IDLE'
        }`}
        title={device.name}
        subtitle={`${device.type} · ${device.firmware} · ${device.ipAddress} · MAC ${device.macAddress} · agentless`}
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-stretch">
        {/* LEFT COLUMN (8 cols): Rate vs Baseline Chart + 4 Inset Stats */}
        <div className="lg:col-span-8 space-y-5">
          <section className="rounded-card border border-tg-border bg-tg-surface p-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono-label text-tg-textMuted">
                REQUESTS PER MINUTE VS BASELINE
              </span>
              <span
                className={cn(
                  'font-mono text-[11px] font-medium',
                  isElevatedRate ? 'text-tg-coral' : 'text-tg-mint',
                )}
              >
                {device.currentReqPerMin} NOW · BASELINE {device.baselineReqPerMin}
              </span>
            </div>

            <div className="h-[225px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={rateSeries} margin={{ top: 12, right: 16, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke="#1E2623" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="label"
                    stroke="#8F9A94"
                    tick={{ fill: '#8F9A94', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    axisLine={{ stroke: '#1E2623' }}
                    tickLine={false}
                  />
                  <YAxis
                    stroke="#8F9A94"
                    tick={{ fill: '#8F9A94', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#1A211E',
                      borderColor: '#2F3A36',
                      borderRadius: '14px',
                      fontSize: '12px',
                      color: '#E9E4D8',
                    }}
                  />
                  <ReferenceLine
                    y={device.baselineReqPerMin}
                    stroke="#7CF2C0"
                    strokeDasharray="4 4"
                    strokeOpacity={0.7}
                  />
                  <Line
                    type="monotone"
                    dataKey="requests"
                    name="Requests/min"
                    stroke={isElevatedRate ? '#FF5A3C' : '#7CF2C0'}
                    strokeWidth={2.4}
                    dot={{ r: 3.5, fill: isElevatedRate ? '#FF5A3C' : '#7CF2C0' }}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Row of Four Inset Stats */}
          <section className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
            <div className="rounded-card border border-tg-border bg-tg-surface p-5">
              <div className="font-mono-label text-tg-textMuted">RISK</div>
              <div
                className={cn(
                  'mt-2.5 font-display text-[32px] font-medium leading-none',
                  device.riskScore >= 100
                    ? 'text-tg-coral'
                    : device.riskScore >= 45
                      ? 'text-tg-amber'
                      : 'text-tg-mint',
                )}
              >
                <CountUp value={device.riskScore} />
              </div>
            </div>

            <div className="rounded-card border border-tg-border bg-tg-surface p-5">
              <div className="font-mono-label text-tg-textMuted">BYTES OUT/MIN</div>
              <div className="mt-2.5 font-display text-[26px] font-medium leading-none text-tg-amber">
                {formatBytesPerMin(device.bytesOutPerMin).replace('/m', '')}
              </div>
            </div>

            <div className="rounded-card border border-tg-border bg-tg-surface p-5">
              <div className="font-mono-label text-tg-textMuted">BYTES IN/MIN</div>
              <div className="mt-2.5 font-display text-[26px] font-medium leading-none text-tg-text">
                {formatBytesPerMin(device.bytesInPerMin).replace('/m', '')}
              </div>
            </div>

            <div className="rounded-card border border-tg-border bg-tg-surface p-5">
              <div className="font-mono-label text-tg-textMuted">STATUS</div>
              <div className="mt-2.5 font-display text-[24px] font-medium leading-tight text-tg-text capitalize">
                {device.status.replace('_', ' ')}
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN (4 cols): Network State & L0-L5 Selector */}
        <aside className="lg:col-span-4 rounded-card border border-tg-border bg-tg-surface p-6 space-y-5">
          <div>
            <div className="font-mono-label text-tg-textMuted">NETWORK STATE</div>
            <h2 className="mt-2 font-display text-[28px] font-medium text-tg-text">
              {device.networkState.activeContainment
                ? `${device.networkState.activeContainment} active`
                : 'Baseline open'}
            </h2>
          </div>

          {/* L0-L5 Selector */}
          <div className="grid grid-cols-6 gap-1.5">
            {CONTAINMENT_LADDER.map((stage) => {
              const safety = evaluateContainmentSafety(device, stage.level, controlMap, false);
              const isForbidden = !safety.allowed;
              const isCurrent = device.networkState.activeContainment === stage.level;

              return (
                <button
                  key={stage.level}
                  type="button"
                  disabled={isForbidden}
                  title={isForbidden ? safety.reason : `${stage.level}: ${stage.name}`}
                  onClick={() => setPendingLevel(stage.level)}
                  className={cn(
                    'flex h-10 items-center justify-center rounded-[10px] border font-mono text-[12px] font-semibold transition-colors',
                    isForbidden &&
                      'tg-hatched cursor-not-allowed border-tg-border text-tg-textMuted opacity-70',
                    !isForbidden &&
                      isCurrent &&
                      'border-tg-mint/70 bg-tg-mint/12 text-tg-mint',
                    !isForbidden &&
                      !isCurrent &&
                      'border-tg-borderStrong bg-tg-surface2 text-tg-text hover:border-tg-mint/60 hover:text-tg-mint',
                  )}
                >
                  {stage.level}
                </button>
              );
            })}
          </div>

          <div className="space-y-2 border-t border-tg-border pt-4 text-[13px]">
            <div className="flex justify-between gap-2">
              <span className="text-tg-textSecondary">VLAN</span>
              <span className="font-mono text-tg-text">{device.networkState.vlan}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-tg-textSecondary">Blocked</span>
              <span className="font-mono text-tg-coral">
                {device.networkState.blockedIps.length > 0
                  ? device.networkState.blockedIps.join(', ')
                  : 'none'}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-tg-textSecondary">Allowlist only</span>
              <span className="font-mono text-tg-text">
                {device.networkState.allowlistOnly ? 'on' : 'off'}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-tg-textSecondary">Isolated</span>
              <span className="font-mono text-tg-text">
                {device.networkState.isolated ? 'yes' : 'no'}
              </span>
            </div>
          </div>

          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              disabled={!latestContainmentLog}
              onClick={() => latestContainmentLog && void rollbackAuditRecord(latestContainmentLog.id)}
              className={cn(
                'flex h-10 w-full items-center justify-center gap-2 rounded-full border text-[13px] font-medium transition-colors',
                latestContainmentLog
                  ? 'border-tg-borderStrong bg-tg-surface2 text-tg-text hover:border-tg-textMuted'
                  : 'cursor-not-allowed border-tg-border bg-tg-surface2/40 text-tg-textMuted',
              )}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {latestContainmentLog ? 'Roll back containment' : 'No active containment'}
            </button>

            {deviceIncident && (
              <Link
                to={`/app/incidents/${deviceIncident.id}`}
                className="flex h-10 w-full items-center justify-center rounded-full border border-tg-mint/55 bg-tg-mint/12 text-[13px] font-semibold text-tg-mint hover:bg-tg-mint/20"
              >
                Open incident {deviceIncident.id}
              </Link>
            )}
          </div>
        </aside>
      </div>

      <ConfirmationDialog
        open={pendingLevel !== null}
        title={`Apply ${pendingLevel ?? ''} to ${device.name} (Simulated)`}
        description={`Execute simulated containment ${pendingLevel ?? ''} while respecting ${tierCfg.label}.`}
        confirmLabel={`Execute ${pendingLevel ?? ''}`}
        tone={pendingLevel === 'L5' ? 'danger' : 'primary'}
        details={[
          `Device: ${device.name} (${device.ipAddress})`,
          `Usage: ${device.usageContext}`,
          'Every containment action is logged to the SHA-256 chain and can be rolled back.',
        ]}
        onCancel={() => setPendingLevel(null)}
        onConfirm={() => void confirmExecution()}
      />
    </div>
  );
}
