import { ArrowLeft, RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ConfirmationDialog } from '@/components/common/ConfirmationDialog';
import { CountUp } from '@/components/common/CountUp';
import { EmptyState } from '@/components/common/EmptyState';
import { StatusBadge } from '@/components/common/StatusBadge';
import { useSimulation } from '@/hooks/useSimulation';
import { useDashboardStore } from '@/store/dashboardStore';
import { useDeviceStore } from '@/store/deviceStore';
import { useIncidentStore } from '@/store/incidentStore';
import { useSystemStore } from '@/store/systemStore';
import type { ContainmentLevel } from '@/types/device';
import { APP_CONFIG, CONTAINMENT_LADDER } from '@/utils/constants';
import { cn, formatRelativeTime } from '@/utils/formatters';
import { evaluateContainmentSafety } from '@/utils/riskCalculator';

type PendingDialog = 'execute' | 'rollback' | 'reject' | null;

export function IncidentInvestigationPage() {
  const { id } = useParams<{ id: string }>();
  const incidents = useIncidentStore((s) => s.incidents);
  const updateIncidentStatus = useIncidentStore((s) => s.updateIncidentStatus);
  const devices = useDeviceStore((s) => s.devices);
  const events = useDashboardStore((s) => s.events);
  const auditLogs = useSystemStore((s) => s.auditLogs);
  const safetyControls = useSystemStore((s) => s.safetyControls);
  const circuitBreaker = useSystemStore((s) => s.circuitBreaker);
  const addToast = useSystemStore((s) => s.addToast);

  const { executeContainment, rollbackAuditRecord } = useSimulation();

  const incident = incidents.find((inc) => inc.id === id);
  const [selectedLevel, setSelectedLevel] = useState<ContainmentLevel>(
    incident?.recommendedLevel ?? 'L2',
  );
  const [pendingDialog, setPendingDialog] = useState<PendingDialog>(null);

  const device = useMemo(
    () => (incident ? devices.find((d) => d.id === incident.deviceId) : undefined),
    [devices, incident],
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

  const latestContainmentLog = useMemo(() => {
    if (!incident) return undefined;
    return [...auditLogs]
      .reverse()
      .find(
        (log) =>
          log.deviceId === incident.deviceId &&
          log.status === 'success' &&
          log.reversible &&
          !log.rolledBackByActionId,
      );
  }, [auditLogs, incident]);

  if (!incident) {
    return (
      <div className="rounded-card border border-tg-border bg-tg-surface p-8">
        <EmptyState
          title="Incident not found"
          description={`Incident "${id ?? ''}" does not exist or was cleared when resetting the simulation.`}
          action={
            <Link
              to="/app/incidents"
              className="inline-flex h-9 items-center gap-2 rounded-full border border-tg-mint/60 bg-tg-mint/10 px-4 text-[13px] font-semibold text-tg-mint hover:bg-tg-mint/20"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Triage
            </Link>
          }
        />
      </div>
    );
  }

  const relatedEvents = events.filter(
    (e) => incident.relatedEventIds.includes(e.id) || e.linkedIncidentId === incident.id,
  );

  const timelineItems =
    relatedEvents.length > 0
      ? relatedEvents.map((evt) => ({
          id: evt.id,
          timeLabel: formatRelativeTime(evt.timestamp).toUpperCase(),
          text: evt.description,
          tone:
            evt.severity === 'critical'
              ? 'coral'
              : evt.severity === 'high'
                ? 'amber'
                : 'mint',
        }))
      : incident.evidence.map((text, idx) => ({
          id: `ev-${idx}`,
          timeLabel: `STEP ${idx + 1}`,
          text,
          tone: idx === incident.evidence.length - 1 ? 'coral' : 'amber',
        }));

  const progressPct = Math.min(
    100,
    Math.round((incident.riskScore / APP_CONFIG.maxRiskScore) * 100),
  );
  const thresholdMarkerPct = Math.round(
    (APP_CONFIG.incidentThreshold / APP_CONFIG.maxRiskScore) * 100,
  );

  const handleConfirm = async () => {
    if (pendingDialog === 'execute') {
      await executeContainment({
        deviceId: incident.deviceId,
        incidentId: incident.id,
        level: selectedLevel,
        reason: incident.recommendationReason,
        performedBy: APP_CONFIG.analyst.name,
        overrideApproval: true,
      });
    } else if (pendingDialog === 'rollback' && latestContainmentLog) {
      await rollbackAuditRecord(latestContainmentLog.id);
    } else if (pendingDialog === 'reject') {
      updateIncidentStatus(incident.id, 'resolved', 'rejected');
      addToast({
        title: 'Incident Dismissed',
        message: `${incident.id} marked resolved without containment.`,
        variant: 'info',
        simulated: true,
      });
    }
    setPendingDialog(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/app/incidents"
          className="inline-flex h-8 items-center gap-1.5 rounded-full border border-tg-border bg-tg-surface px-3.5 text-[12px] font-medium text-tg-textSecondary hover:text-tg-text"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Triage
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/app/devices/${incident.deviceId}`}
            className="inline-flex h-8 items-center rounded-full border border-tg-border bg-tg-surface px-3.5 font-mono text-[11px] text-tg-textSecondary hover:text-tg-text"
          >
            Inspect {incident.deviceName} →
          </Link>
          {incident.status !== 'resolved' && (
            <button
              type="button"
              onClick={() => setPendingDialog('reject')}
              className="inline-flex h-8 items-center rounded-full border border-tg-borderStrong bg-tg-surface px-3.5 text-[12px] font-medium text-tg-textSecondary hover:text-tg-coral"
            >
              Dismiss / False Positive
            </button>
          )}
        </div>
      </div>

      {/* Three Columns */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-stretch">
        {/* LEFT COLUMN: Headline + Vertical Evidence Timeline */}
        <section className="lg:col-span-4 space-y-6">
          <div>
            <div className="font-mono-label text-tg-textMuted">
              {incident.id} · {incident.severity.toUpperCase()} · {incident.status.toUpperCase()}
            </div>
            <h1 className="mt-2.5 font-display text-[30px] font-medium leading-[1.14] text-tg-text sm:text-[34px]">
              {incident.detectionType}
            </h1>
            <p className="mt-2.5 text-[13px] leading-[20px] text-tg-textSecondary">
              {incident.summary}
            </p>
          </div>

          <div className="relative space-y-5 pl-6 before:absolute before:left-[5px] before:top-2 before:bottom-2 before:w-px before:bg-tg-borderStrong">
            {timelineItems.map((item) => (
              <div key={item.id} className="relative">
                <span
                  className={cn(
                    'absolute -left-6 top-1 h-2.5 w-2.5 rounded-full',
                    item.tone === 'coral' && 'bg-tg-coral',
                    item.tone === 'amber' && 'bg-tg-amber',
                    item.tone === 'mint' && 'bg-tg-mint',
                  )}
                />
                <div className="font-mono-label text-tg-textMuted">{item.timeLabel}</div>
                <p className="mt-1 text-[13px] leading-[20px] text-tg-text">{item.text}</p>
              </div>
            ))}

            {incident.evidence.map((ev, i) => (
              <div key={`note-${i}`} className="relative">
                <span className="absolute -left-6 top-1.5 h-2 w-2 rounded-full border border-tg-borderStrong bg-tg-surface" />
                <div className="font-mono-label text-tg-textMuted">FORENSIC EVIDENCE</div>
                <p className="mt-1 text-[13px] leading-[20px] text-tg-textSecondary">{ev}</p>
              </div>
            ))}
          </div>
        </section>

        {/* CENTRE COLUMN: Vertical Containment Ladder */}
        <section className="lg:col-span-4 rounded-card border border-tg-border bg-tg-surface p-5">
          <div className="font-mono-label mb-4 text-tg-textMuted">
            CONTAINMENT LADDER · {incident.deviceName.toUpperCase()} · TIER {incident.safetyTier} ·{' '}
            {incident.inUse ? 'IN USE' : 'IDLE'}
          </div>

          <div className="space-y-2">
            {CONTAINMENT_LADDER.map((stage) => {
              const safety = device
                ? evaluateContainmentSafety(device, stage.level, controlMap, false)
                : { allowed: true, requiresApproval: false, reason: '' };
              const isForbidden = !safety.allowed;
              const isRecommended = incident.recommendedLevel === stage.level;
              const isSelected = selectedLevel === stage.level;
              const isActiveOnDevice = device?.networkState.activeContainment === stage.level;

              return (
                <button
                  key={stage.level}
                  type="button"
                  disabled={isForbidden}
                  onClick={() => setSelectedLevel(stage.level)}
                  className={cn(
                    'flex w-full items-center justify-between gap-3 rounded-inner border px-4 py-3 text-left transition-colors',
                    isForbidden &&
                      'tg-hatched cursor-not-allowed border-tg-border text-tg-textMuted opacity-75',
                    !isForbidden &&
                      isSelected &&
                      'border-tg-mint/70 bg-tg-mint/10 text-tg-mint',
                    !isForbidden &&
                      !isSelected &&
                      isRecommended &&
                      'border-tg-coral/60 bg-tg-coral/15 text-tg-coral',
                    !isForbidden &&
                      !isSelected &&
                      !isRecommended &&
                      'border-tg-border bg-tg-surface2/70 text-tg-text hover:border-tg-mint/45',
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={cn(
                        'font-mono text-[12px] font-semibold',
                        isForbidden
                          ? 'text-tg-textMuted'
                          : isSelected
                            ? 'text-tg-mint'
                            : isRecommended
                              ? 'text-tg-coral'
                              : 'text-tg-textSecondary',
                      )}
                    >
                      {stage.level}
                    </span>
                    <span className="truncate text-[13px] font-medium">{stage.name}</span>
                  </div>

                  <span
                    className={cn(
                      'shrink-0 font-mono text-[10px] font-medium uppercase tracking-[0.08em]',
                      isForbidden
                        ? 'text-tg-textMuted'
                        : isSelected
                          ? 'text-tg-mint'
                          : isRecommended
                            ? 'text-tg-coral'
                            : isActiveOnDevice
                              ? 'text-tg-mint'
                              : safety.requiresApproval
                                ? 'text-tg-amber'
                                : 'text-tg-mint',
                    )}
                  >
                    {isForbidden
                      ? `LOCKED · TIER ${incident.safetyTier}`
                      : isSelected && isRecommended
                        ? 'SELECTED · RECOMMENDED'
                        : isSelected
                          ? 'SELECTED'
                          : isRecommended
                            ? 'RECOMMENDED'
                            : isActiveOnDevice
                              ? 'ACTIVE'
                              : safety.requiresApproval
                                ? 'APPROVAL'
                                : 'SAFE'}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setPendingDialog('execute')}
              className="inline-flex h-10 flex-1 items-center justify-center rounded-full bg-tg-coral px-5 text-[13px] font-semibold text-tg-bg hover:opacity-90"
            >
              Execute {selectedLevel} · simulated
            </button>

            <button
              type="button"
              disabled={!latestContainmentLog}
              onClick={() => setPendingDialog('rollback')}
              className={cn(
                'inline-flex h-10 items-center justify-center gap-1.5 rounded-full border px-4 text-[13px] font-medium transition-colors',
                latestContainmentLog
                  ? 'border-tg-borderStrong bg-tg-surface2 text-tg-text hover:border-tg-textMuted'
                  : 'cursor-not-allowed border-tg-border bg-tg-surface2/40 text-tg-textMuted',
              )}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Roll back
            </button>
          </div>
        </section>

        {/* RIGHT COLUMN: Why Score Panel */}
        <section className="lg:col-span-4 rounded-card border border-tg-border bg-tg-surface p-6 space-y-5">
          <div>
            <div className="font-mono-label text-tg-textMuted">
              WHY <CountUp value={incident.riskScore} />?
            </div>
            <div className="mt-3 font-display text-[30px] font-medium leading-[1.15] text-tg-text tabular-nums">
              {incident.riskBreakdown.severity} × {incident.riskBreakdown.confidence} ×{' '}
              {incident.riskBreakdown.tierMultiplier} = {incident.riskBreakdown.singleEventScore}
            </div>
            <p className="mt-2.5 text-[13px] leading-[20px] text-tg-textSecondary">
              Severity, confidence and Tier {incident.safetyTier} weight. Accumulated with earlier
              events, minus {incident.riskBreakdown.decayApplied} decay.
            </p>
          </div>

          {/* Progress Bar with 100 Threshold Marker */}
          <div>
            <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-tg-surface2">
              <div
                className={cn(
                  'h-full rounded-full transition-all',
                  incident.riskScore >= APP_CONFIG.incidentThreshold ? 'bg-tg-coral' : 'bg-tg-mint',
                )}
                style={{ width: `${progressPct}%` }}
              />
              <div
                aria-hidden="true"
                className="absolute inset-y-0 w-[2px] bg-tg-text"
                style={{ left: `${thresholdMarkerPct}%` }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-tg-textMuted">
              <span>0</span>
              <span className="text-tg-text">{APP_CONFIG.incidentThreshold}</span>
              <span>{APP_CONFIG.maxRiskScore}</span>
            </div>
          </div>

          {/* Safety Restrictions Amber Callout */}
          <div className="rounded-inner border border-tg-amber/30 bg-tg-amber/10 p-4 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-label text-tg-amber">SAFETY RESTRICTIONS</span>
              <StatusBadge tone="amber">Tier {incident.safetyTier}</StatusBadge>
            </div>
            {incident.safetyRestrictions.map((rule) => (
              <p key={rule} className="text-[12px] leading-[18px] text-tg-amber">
                {rule}
              </p>
            ))}
          </div>
        </section>
      </div>

      <ConfirmationDialog
        open={pendingDialog !== null}
        title={
          pendingDialog === 'execute'
            ? `Execute ${selectedLevel} on ${incident.deviceName}`
            : pendingDialog === 'rollback'
              ? `Roll back containment on ${incident.deviceName}`
              : `Dismiss ${incident.id}`
        }
        description={
          pendingDialog === 'execute'
            ? `Apply simulated ${selectedLevel} containment while respecting Tier ${incident.safetyTier} patient safety rules.`
            : pendingDialog === 'rollback'
              ? `Restore ${incident.deviceName} to its previous simulated network state.`
              : 'Resolve this incident as benign / false positive without network action.'
        }
        confirmLabel={
          pendingDialog === 'execute'
            ? `Execute ${selectedLevel}`
            : pendingDialog === 'rollback'
              ? 'Roll back'
              : 'Dismiss'
        }
        tone={pendingDialog === 'execute' ? 'danger' : 'warning'}
        onCancel={() => setPendingDialog(null)}
        onConfirm={() => void handleConfirm()}
      />
    </div>
  );
}
