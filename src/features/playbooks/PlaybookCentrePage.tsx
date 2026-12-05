import { AlertTriangle, CheckCircle2, Lock, Play, RotateCcw, ShieldCheck } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ConfirmationDialog } from '@/components/common/ConfirmationDialog';
import { StatusBadge } from '@/components/common/StatusBadge';
import { PageHeader } from '@/components/layout/PageHeader';
import { useSimulation } from '@/hooks/useSimulation';
import { useDeviceStore } from '@/store/deviceStore';
import { useIncidentStore } from '@/store/incidentStore';
import { useSystemStore } from '@/store/systemStore';
import type { ContainmentLevel, SafetyTier } from '@/types/device';
import type { PlaybookExecutionResult } from '@/types/playbook';
import { APP_CONFIG, CONTAINMENT_LADDER, SAFETY_TIER_CONFIG } from '@/utils/constants';
import { cn } from '@/utils/formatters';
import { evaluateContainmentSafety } from '@/utils/riskCalculator';

export function PlaybookCentrePage() {
  const [searchParams] = useSearchParams();
  const devices = useDeviceStore((s) => s.devices);
  const incidents = useIncidentStore((s) => s.incidents);
  const auditLogs = useSystemStore((s) => s.auditLogs);
  const safetyControls = useSystemStore((s) => s.safetyControls);
  const circuitBreaker = useSystemStore((s) => s.circuitBreaker);
  const environmentMode = useSystemStore((s) => s.environmentMode);

  const { executeContainment, rollbackAuditRecord } = useSimulation();

  const initialDeviceId = searchParams.get('device') ?? 'DEV-MRI-01';
  const initialLevel = (searchParams.get('level') as ContainmentLevel | null) ?? 'L2';

  const [selectedDeviceId, setSelectedDeviceId] = useState(initialDeviceId);
  const [selectedLevel, setSelectedLevel] = useState<ContainmentLevel>(initialLevel);
  const [targetIp, setTargetIp] = useState('185.220.101.44');
  const [customReason, setCustomReason] = useState(
    'Neutralize suspicious C2 communication while maintaining clinical scan uptime.',
  );
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [lastResult, setLastResult] = useState<PlaybookExecutionResult | null>(null);

  const prioritizedDevices = useMemo(
    () => [...devices].sort((a, b) => b.riskScore - a.riskScore),
    [devices],
  );

  const selectedDevice = useMemo(
    () => devices.find((d) => d.id === selectedDeviceId) ?? prioritizedDevices[0],
    [devices, prioritizedDevices, selectedDeviceId],
  );

  useEffect(() => {
    const devParam = searchParams.get('device');
    const lvlParam = searchParams.get('level') as ContainmentLevel | null;
    if (devParam) setSelectedDeviceId(devParam);
    if (lvlParam) setSelectedLevel(lvlParam);
  }, [searchParams]);

  const activeIncident = useMemo(
    () =>
      selectedDevice
        ? incidents.find((i) => i.deviceId === selectedDevice.id && i.status !== 'resolved')
        : undefined,
    [incidents, selectedDevice],
  );

  const recommendedLevel = activeIncident?.recommendedLevel ?? 'L2';

  const levelSpec = useMemo(
    () => CONTAINMENT_LADDER.find((l) => l.level === selectedLevel) ?? CONTAINMENT_LADDER[2],
    [selectedLevel],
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

  const safetyEvaluation = selectedDevice
    ? evaluateContainmentSafety(selectedDevice, selectedLevel, controlMap, false)
    : { allowed: false, requiresApproval: true, reason: 'No device selected.' };

  const activeAuditForDevice = useMemo(() => {
    if (!selectedDevice) return undefined;
    return [...auditLogs]
      .reverse()
      .find(
        (log) =>
          log.deviceId === selectedDevice.id &&
          log.status === 'success' &&
          log.reversible &&
          !log.rolledBackByActionId,
      );
  }, [auditLogs, selectedDevice]);

  if (!selectedDevice) return null;

  const runExecution = async (overrideApproval = false) => {
    const res = await executeContainment({
      deviceId: selectedDevice.id,
      incidentId: activeIncident?.id,
      level: selectedLevel,
      reason: customReason,
      targetIp,
      performedBy: APP_CONFIG.analyst.name,
      overrideApproval,
    });
    setLastResult(res);
    setConfirmOpen(false);
  };

  const handleExecuteClick = () => {
    if (
      levelSpec.impactRisk === 'high' ||
      levelSpec.impactRisk === 'critical' ||
      safetyEvaluation.requiresApproval
    ) {
      setConfirmOpen(true);
      return;
    }
    void runExecution(false);
  };

  const handleUndo = async () => {
    const targetAuditId = lastResult?.auditRecordId ?? activeAuditForDevice?.id;
    if (!targetAuditId) return;
    const res = await rollbackAuditRecord(targetAuditId);
    setLastResult(res);
  };

  const tiers: SafetyTier[] = [1, 2, 3];

  return (
    <div className="flex flex-1 flex-col gap-5">
      <PageHeader
        className="mb-0"
        eyebrow="REVERSIBLE CONTAINMENT LADDER"
        title="Climb only as high as the patient allows."
        subtitle="Every step has a rollback. The higher you go, the more approval it needs."
        actions={
          <select
            aria-label="Target device"
            value={selectedDevice.id}
            onChange={(e) => {
              setSelectedDeviceId(e.target.value);
              setLastResult(null);
            }}
            className="h-9 rounded-full border border-tg-borderStrong bg-tg-surface px-4 text-[12px] font-medium text-tg-text focus:border-tg-mint focus:outline-none"
          >
            {prioritizedDevices.map((d) => (
              <option key={d.id} value={d.id} className="bg-tg-surface text-tg-text">
                {d.name} · Risk {d.riskScore} · Tier {d.safetyTier}
              </option>
            ))}
          </select>
        }
      />

      {/* Six Cards in a Row (L0 - L5) */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {CONTAINMENT_LADDER.map((stage) => {
          const isRecommended = stage.level === recommendedLevel;
          const isSelected = stage.level === selectedLevel;
          const safety = evaluateContainmentSafety(selectedDevice, stage.level, controlMap, false);

          return (
            <button
              key={stage.level}
              type="button"
              onClick={() => setSelectedLevel(stage.level)}
              className={cn(
                'flex min-h-[168px] flex-col justify-between rounded-card border p-5 text-left transition-colors',
                isSelected
                  ? 'border-tg-mint/70 bg-tg-mint/10'
                  : isRecommended
                    ? 'border-tg-coral/70 bg-tg-surface'
                    : 'border-tg-border bg-tg-surface hover:border-tg-mint/45',
                !safety.allowed && 'tg-hatched',
              )}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={cn(
                      'font-display text-[32px] font-medium leading-none',
                      isSelected
                        ? 'text-tg-mint'
                        : isRecommended
                          ? 'text-tg-coral'
                          : 'text-tg-text',
                    )}
                  >
                    {stage.level}
                  </span>
                  {!safety.allowed && <Lock className="h-3.5 w-3.5 text-tg-textMuted" />}
                </div>
                <div className="mt-2.5 text-[14px] font-semibold text-tg-text">
                  {stage.name}
                </div>
              </div>

              <div className="mt-4 space-y-1">
                <div className="text-[11px] text-tg-textSecondary">{stage.approvalPolicy}</div>
                <div
                  className={cn(
                    'text-[12px] font-medium',
                    stage.disruptiveToClinicalUse ? 'text-tg-amber' : 'text-tg-mint',
                  )}
                >
                  {stage.disruptiveToClinicalUse ? 'Disruptive' : 'Reversible'}
                </div>
              </div>
            </button>
          );
        })}
      </section>

      {/* Three-Column Tier Strip from SAFETY_TIER_CONFIG */}
      <section className="grid grid-cols-1 divide-y divide-tg-border rounded-card border border-tg-border bg-tg-surface lg:grid-cols-3 lg:divide-x lg:divide-y-0">
        {tiers.map((tier) => {
          const cfg = SAFETY_TIER_CONFIG[tier];
          return (
            <div key={tier} className="p-6">
              <div className="font-mono-label text-tg-textMuted">
                TIER {tier} · ×{cfg.multiplier}
              </div>
              <div className="mt-2 font-display text-[24px] font-medium text-tg-text">
                Auto up to {cfg.autoContainmentMax}
              </div>
              <p className="mt-1.5 text-[12px] leading-[18px] text-tg-textSecondary">
                {cfg.description}
              </p>
            </div>
          );
        })}
      </section>

      {/* Execution & Rollback Panel */}
      <section className="grid flex-1 grid-cols-1 gap-5 lg:grid-cols-12 lg:items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-label text-tg-textMuted">
              BEFORE & AFTER · {selectedDevice.name.toUpperCase()}
            </span>
            <StatusBadge tone="amber">
              {environmentMode === 'shadow' ? 'Shadow Mode (Log Only)' : 'Simulated Adapter'}
            </StatusBadge>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-inner border border-tg-border bg-tg-surface2 p-4 space-y-1.5 text-[12px]">
              <div className="font-mono-label text-tg-textMuted">CURRENT STATE</div>
              <div className="flex justify-between pt-1">
                <span className="text-tg-textSecondary">VLAN</span>
                <span className="font-mono text-tg-text">{selectedDevice.networkState.vlan}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-tg-textSecondary">Active level</span>
                <span className="font-mono text-tg-text">
                  {selectedDevice.networkState.activeContainment ?? 'Baseline'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-tg-textSecondary">Blocked IPs</span>
                <span className="font-mono text-tg-text">
                  {selectedDevice.networkState.blockedIps.length}
                </span>
              </div>
            </div>

            <div className="rounded-inner border border-tg-mint/30 bg-tg-surface2 p-4 space-y-1.5 text-[12px]">
              <div className="font-mono-label text-tg-mint">PROPOSED {selectedLevel}</div>
              <p className="pt-1 text-tg-text">{levelSpec.shortDescription}</p>
              <p className="text-[11px] text-tg-textSecondary">{levelSpec.rollbackDescription}</p>
            </div>
          </div>

          <div
            className={cn(
              'flex items-start gap-2.5 rounded-inner border p-3.5 text-[12px]',
              safetyEvaluation.allowed
                ? 'border-tg-mint/35 bg-tg-mint/10 text-tg-mint'
                : 'border-tg-amber/35 bg-tg-amber/10 text-tg-amber',
            )}
          >
            {safetyEvaluation.allowed ? (
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <Lock className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span>{safetyEvaluation.reason}</span>
          </div>
        </div>

        <div className="lg:col-span-6 rounded-card border border-tg-border bg-tg-surface p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="font-mono-label text-tg-textMuted">
              EXECUTION · {selectedLevel} {levelSpec.name.toUpperCase()}
            </div>

            {selectedLevel === 'L2' && (
              <div>
                <label
                  htmlFor="pb-target-ip"
                  className="font-mono-label mb-1.5 block text-tg-textMuted"
                >
                  Malicious Destination IP
                </label>
                <input
                  id="pb-target-ip"
                  type="text"
                  value={targetIp}
                  onChange={(e) => setTargetIp(e.target.value)}
                  className="font-mono h-10 w-full rounded-full border border-tg-border bg-tg-surface2 px-4 text-[13px] text-tg-text focus:border-tg-mint focus:outline-none"
                />
              </div>
            )}

            <div>
              <label htmlFor="pb-reason" className="font-mono-label mb-1.5 block text-tg-textMuted">
                Audit Reason
              </label>
              <input
                id="pb-reason"
                type="text"
                value={customReason}
                onChange={(e) => setCustomReason(e.target.value)}
                className="h-10 w-full rounded-full border border-tg-border bg-tg-surface2 px-4 text-[13px] text-tg-text focus:border-tg-mint focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-end gap-2.5">
              {(lastResult?.auditRecordId || activeAuditForDevice) && (
                <button
                  type="button"
                  onClick={() => void handleUndo()}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full border border-tg-borderStrong bg-tg-surface2 px-4 text-[13px] font-medium text-tg-amber hover:border-tg-amber"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Roll back
                </button>
              )}

              <button
                type="button"
                disabled={!safetyEvaluation.allowed}
                onClick={handleExecuteClick}
                className={cn(
                  'inline-flex h-10 items-center gap-2 rounded-full px-5 text-[13px] font-semibold transition-opacity',
                  safetyEvaluation.allowed
                    ? 'bg-tg-coral text-tg-bg hover:opacity-90'
                    : 'cursor-not-allowed border border-tg-border bg-tg-surface2 text-tg-textMuted',
                )}
              >
                <Play className="h-3.5 w-3.5" />
                Execute {selectedLevel} · simulated
              </button>
            </div>

            {lastResult && (
              <div
                className={cn(
                  'flex items-start gap-2.5 rounded-inner border p-3.5 text-[12px]',
                  lastResult.success
                    ? 'border-tg-mint/35 bg-tg-mint/10 text-tg-mint'
                    : 'border-tg-amber/35 bg-tg-amber/10 text-tg-amber',
                )}
              >
                {lastResult.success ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <span>{lastResult.message}</span>
              </div>
            )}
          </div>
        </div>
      </section>

      <ConfirmationDialog
        open={confirmOpen}
        title={`Confirm ${selectedLevel} on ${selectedDevice.name}`}
        description={safetyEvaluation.reason}
        confirmLabel={`Approve & Execute ${selectedLevel}`}
        tone={selectedLevel === 'L5' ? 'danger' : 'warning'}
        details={[
          `Target: ${selectedDevice.name} (${selectedDevice.ipAddress})`,
          `Tier ${selectedDevice.safetyTier} · ${selectedDevice.usageContext}`,
          `Rollback: ${levelSpec.rollbackDescription}`,
        ]}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void runExecution(true)}
      />
    </div>
  );
}
