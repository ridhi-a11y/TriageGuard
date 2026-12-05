import { ArrowUpRight, CheckCircle2, Search, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ConfirmationDialog } from '@/components/common/ConfirmationDialog';
import { CountUp } from '@/components/common/CountUp';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingState } from '@/components/common/LoadingState';
import { StatusBadge } from '@/components/common/StatusBadge';
import { PageHeader } from '@/components/layout/PageHeader';
import { useSimulation } from '@/hooks/useSimulation';
import { useDashboardStore } from '@/store/dashboardStore';
import { useDeviceStore } from '@/store/deviceStore';
import { useIncidentStore } from '@/store/incidentStore';
import { useSystemStore } from '@/store/systemStore';
import type { IncidentStatus } from '@/types/incident';
import { APP_CONFIG, CONTAINMENT_LADDER } from '@/utils/constants';
import { cn, formatRelativeTime } from '@/utils/formatters';
import { evaluateContainmentSafety } from '@/utils/riskCalculator';

export function IncidentQueuePage() {
  const navigate = useNavigate();
  const { executeContainment } = useSimulation();
  const incidents = useIncidentStore((s) => s.incidents);
  const loading = useIncidentStore((s) => s.loading);
  const devices = useDeviceStore((s) => s.devices);
  const suspiciousDestinations = useDashboardStore((s) => s.suspiciousDestinations);
  const safetyControls = useSystemStore((s) => s.safetyControls);
  const circuitBreaker = useSystemStore((s) => s.circuitBreaker);

  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | IncidentStatus>('all');
  const [deviceFilter, setDeviceFilter] = useState('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const deviceOptions = useMemo(
    () => Array.from(new Set(incidents.map((i) => i.deviceName))).sort(),
    [incidents],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...incidents]
      .sort((a, b) => b.riskScore - a.riskScore)
      .filter((inc) => {
        if (statusFilter !== 'all' && inc.status !== statusFilter) return false;
        if (severityFilter !== 'all' && inc.severity !== severityFilter) return false;
        if (deviceFilter !== 'all' && inc.deviceName !== deviceFilter) return false;
        if (
          q &&
          !inc.id.toLowerCase().includes(q) &&
          !inc.deviceName.toLowerCase().includes(q) &&
          !inc.detectionType.toLowerCase().includes(q) &&
          !inc.assignedAnalyst.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      });
  }, [deviceFilter, incidents, search, severityFilter, statusFilter]);

  useEffect(() => {
    if (filtered.length === 0) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !filtered.some((i) => i.id === selectedId)) {
      setSelectedId(filtered[0].id);
    }
  }, [filtered, selectedId]);

  const selectedIncident = useMemo(
    () => filtered.find((i) => i.id === selectedId) ?? filtered[0] ?? null,
    [filtered, selectedId],
  );

  const selectedDevice = useMemo(
    () =>
      selectedIncident
        ? devices.find((d) => d.id === selectedIncident.deviceId) ?? null
        : null,
    [devices, selectedIncident],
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

  const ladderEvaluation = useMemo(() => {
    return CONTAINMENT_LADDER.map((stage) => {
      const check = selectedDevice
        ? evaluateContainmentSafety(selectedDevice, stage.level, controlMap, false)
        : { allowed: true, requiresApproval: false, reason: '' };
      return {
        ...stage,
        allowed: check.allowed,
        isRecommended: selectedIncident?.recommendedLevel === stage.level,
      };
    });
  }, [controlMap, selectedDevice, selectedIncident]);

  const affectedDevices = useMemo(() => {
    if (!selectedIncident) return [];
    const relatedNames = new Set<string>([selectedIncident.deviceName]);
    for (const dest of suspiciousDestinations) {
      if (dest.affectedDevices.includes(selectedIncident.deviceName)) {
        dest.affectedDevices.forEach((n) => relatedNames.add(n));
      }
    }
    const primary = devices.filter((d) => relatedNames.has(d.name));
    const sameDept = selectedDevice
      ? devices.filter(
          (d) => d.department === selectedDevice.department && !relatedNames.has(d.name),
        )
      : [];
    return [...primary, ...sameDept].slice(0, 6);
  }, [devices, selectedDevice, selectedIncident, suspiciousDestinations]);

  const targetIp = useMemo(() => {
    if (!selectedIncident) return '185.220.101.44';
    const match = suspiciousDestinations.find((d) =>
      d.affectedDevices.includes(selectedIncident.deviceName),
    );
    return match?.ip ?? '185.220.101.44';
  }, [selectedIncident, suspiciousDestinations]);

  const handleApplyRecommended = async () => {
    if (!selectedIncident) return;
    await executeContainment({
      deviceId: selectedIncident.deviceId,
      incidentId: selectedIncident.id,
      level: selectedIncident.recommendedLevel,
      reason: selectedIncident.recommendationReason,
      targetIp,
      performedBy: APP_CONFIG.analyst.name,
      overrideApproval: true,
    });
    setConfirmOpen(false);
  };

  if (loading && incidents.length === 0) {
    return <LoadingState label="Computing risk triage queue..." />;
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
      <PageHeader
        className="mb-2"
        eyebrow={`RISK TRIAGE WORKSPACE · THRESHOLD ${APP_CONFIG.incidentThreshold}`}
        title={
          <>
            Rank by real risk.{' '}
            <span className="italic text-tg-mint">Act only as far as safety allows.</span>
          </>
        }
        subtitle="One ranked incident per device. Severity × confidence × tier weight, decayed over time."
      />

      {/* Aligned Filter Toolbar Row above the 3-column grid */}
      <section className="flex flex-wrap items-center gap-3 rounded-card border border-tg-border bg-tg-surface p-3.5">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-tg-textMuted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search device, incident ID, or detection..."
            className="h-9 w-full rounded-full border border-tg-borderStrong bg-tg-bg pr-3.5 pl-9 text-[12px] text-tg-text placeholder:text-tg-textMuted focus:border-tg-mint focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter by severity"
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value)}
          className="h-9 rounded-full border border-tg-borderStrong bg-tg-bg px-3.5 text-[12px] text-tg-text"
        >
          <option value="all">All Severities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | IncidentStatus)}
          className="h-9 rounded-full border border-tg-borderStrong bg-tg-bg px-3.5 text-[12px] text-tg-text"
        >
          <option value="all">All Statuses</option>
          <option value="open">Open</option>
          <option value="investigating">Investigating</option>
          <option value="contained">Contained</option>
          <option value="resolved">Resolved</option>
        </select>

        <select
          aria-label="Filter by device"
          value={deviceFilter}
          onChange={(e) => setDeviceFilter(e.target.value)}
          className="h-9 rounded-full border border-tg-borderStrong bg-tg-bg px-3.5 text-[12px] text-tg-text"
        >
          <option value="all">All Devices</option>
          {deviceOptions.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>

        <span className="ml-auto font-mono text-[11px] text-tg-textMuted">
          {filtered.length} OF {incidents.length} INCIDENTS
        </span>
      </section>

      {/* Symmetrical 3-Column Triage Grid (Equal widths, fills remaining viewport height, aligned edges) */}
      <div className="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-12 lg:items-stretch">
        {/* LEFT (4 cols): Incident / Alert Queue List */}
        <section className="flex min-h-[620px] flex-col rounded-card border border-tg-border bg-tg-surface p-5 lg:col-span-4 lg:max-h-[calc(100vh-14.5rem)]">
          <div className="mb-3 flex shrink-0 items-center justify-between gap-2 border-b border-tg-border pb-3">
            <span className="font-mono-label text-tg-textMuted">INCIDENT QUEUE</span>
            <span className="font-mono text-[10px] text-tg-textSecondary">
              SORTED BY RISK
            </span>
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto pr-1">
            {filtered.length === 0 ? (
              <EmptyState
                title="No incidents match"
                description="Adjust severity, status, or device filters to inspect the queue."
              />
            ) : (
              filtered.map((inc) => {
                const active = selectedIncident?.id === inc.id;
                const scoreColor =
                  inc.riskScore >= APP_CONFIG.incidentThreshold
                    ? 'text-tg-coral'
                    : inc.riskScore >= 55
                      ? 'text-tg-amber'
                      : 'text-tg-mint';
                const sevTone =
                  inc.severity === 'critical'
                    ? 'coral'
                    : inc.severity === 'high'
                      ? 'amber'
                      : 'mint';

                return (
                  <button
                    key={inc.id}
                    type="button"
                    onClick={() => setSelectedId(inc.id)}
                    className={cn(
                      'w-full rounded-inner border p-3.5 text-left transition-colors',
                      active
                        ? 'border-tg-mint/60 bg-tg-mint/10'
                        : 'border-tg-border bg-tg-surface2/60 hover:border-tg-borderStrong hover:bg-tg-surface2',
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={cn(
                            'w-10 shrink-0 font-display text-[24px] font-medium leading-none tabular-nums',
                            scoreColor,
                          )}
                        >
                          <CountUp value={inc.riskScore} />
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-[13px] font-semibold text-tg-text">
                              {inc.deviceName}
                            </span>
                            <span className="font-mono text-[10px] text-tg-textMuted">
                              {inc.id}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-[11px] text-tg-textSecondary">
                            {inc.detectionType}
                          </p>
                        </div>
                      </div>

                      <StatusBadge
                        tone={sevTone}
                        className="min-w-[74px] justify-center"
                      >
                        {inc.severity}
                      </StatusBadge>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between gap-2 font-mono text-[10px] text-tg-textMuted">
                      <span className="uppercase">{inc.status}</span>
                      <span>
                        {inc.recommendedLevel} · TIER {inc.safetyTier} ·{' '}
                        {formatRelativeTime(inc.updatedAt)}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* CENTER (4 cols): Selected Incident Details */}
        <section className="flex min-h-[620px] flex-col rounded-card border border-tg-border bg-tg-surface p-5 lg:col-span-4 lg:max-h-[calc(100vh-14.5rem)]">
          <div className="mb-3 flex shrink-0 items-center justify-between gap-2 border-b border-tg-border pb-3">
            <span className="font-mono-label text-tg-textMuted">SELECTED INCIDENT</span>
            {selectedIncident && (
              <span className="font-mono text-[10px] text-tg-mint">{selectedIncident.id}</span>
            )}
          </div>

          {!selectedIncident ? (
            <div className="flex flex-1 items-center justify-center">
              <EmptyState
                title="Select an incident"
                description="Choose an item from the queue to inspect evidence and risk calculations."
              />
            </div>
          ) : (
            <>
              <div className="flex-1 space-y-4 overflow-y-auto pr-1">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge
                      tone={
                        selectedIncident.severity === 'critical'
                          ? 'coral'
                          : selectedIncident.severity === 'high'
                            ? 'amber'
                            : 'mint'
                      }
                      className="min-w-[76px] justify-center"
                    >
                      {selectedIncident.severity}
                    </StatusBadge>
                    <StatusBadge
                      tone={selectedIncident.status === 'contained' ? 'mint' : 'neutral'}
                      className="min-w-[92px] justify-center"
                    >
                      {selectedIncident.status}
                    </StatusBadge>
                    <StatusBadge tone="neutral">
                      Tier {selectedIncident.safetyTier} ·{' '}
                      {selectedIncident.inUse ? 'In Use' : 'Idle'}
                    </StatusBadge>
                  </div>

                  <h2 className="mt-3 font-display text-[24px] font-medium leading-tight text-tg-text">
                    {selectedIncident.deviceName} · {selectedIncident.detectionType}
                  </h2>
                  <p className="mt-1 font-mono text-[11px] text-tg-textMuted">
                    Rule: {selectedIncident.triggeredRule} · Analyst: {selectedIncident.assignedAnalyst}
                  </p>
                  <p className="mt-2.5 text-[13px] leading-[20px] text-tg-textSecondary">
                    {selectedIncident.summary}
                  </p>
                </div>

                {/* Risk Breakdown */}
                <div className="rounded-inner border border-tg-border bg-tg-surface2/70 p-3.5">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-tg-textMuted">
                      RISK CALCULATION
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-tg-coral">
                      SCORE {selectedIncident.riskScore} / {selectedIncident.riskBreakdown.threshold}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center font-mono text-[11px]">
                    <div className="rounded-inner border border-tg-border bg-tg-bg/60 p-2">
                      <div className="text-[9px] text-tg-textMuted">SEVERITY</div>
                      <div className="mt-0.5 text-tg-text">
                        {selectedIncident.riskBreakdown.severity}
                      </div>
                    </div>
                    <div className="rounded-inner border border-tg-border bg-tg-bg/60 p-2">
                      <div className="text-[9px] text-tg-textMuted">CONFIDENCE</div>
                      <div className="mt-0.5 text-tg-text">
                        {Math.round(selectedIncident.riskBreakdown.confidence * 100)}%
                      </div>
                    </div>
                    <div className="rounded-inner border border-tg-border bg-tg-bg/60 p-2">
                      <div className="text-[9px] text-tg-textMuted">TIER MULT</div>
                      <div className="mt-0.5 text-tg-mint">
                        ×{selectedIncident.riskBreakdown.tierMultiplier}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Forensic Evidence */}
                <div>
                  <div className="mb-2 font-mono text-[10px] uppercase tracking-[0.08em] text-tg-textMuted">
                    FORENSIC EVIDENCE
                  </div>
                  <ul className="space-y-2">
                    {selectedIncident.evidence.map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2 rounded-inner border border-tg-border bg-tg-surface2/50 px-3 py-2 text-[12px] leading-[18px] text-tg-textSecondary"
                      >
                        <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-tg-amber" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Footer Action Row */}
              <div className="mt-4 grid shrink-0 grid-cols-2 gap-2.5 border-t border-tg-border pt-3">
                <Link
                  to={`/app/incidents/${selectedIncident.id}`}
                  className="flex h-10 items-center justify-center gap-1.5 rounded-full border border-tg-mint/55 bg-tg-mint/12 px-4 text-[12px] font-semibold text-tg-mint hover:bg-tg-mint/20"
                >
                  <span>Investigate Case</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  to={`/app/devices/${selectedIncident.deviceId}`}
                  className="flex h-10 items-center justify-center rounded-full border border-tg-borderStrong bg-tg-surface2 px-4 text-[12px] font-medium text-tg-text hover:border-tg-mint/45"
                >
                  Inspect Device
                </Link>
              </div>
            </>
          )}
        </section>

        {/* RIGHT (4 cols): Recommended Actions + Affected Devices */}
        <section className="flex min-h-[620px] flex-col rounded-card border border-tg-border bg-tg-surface p-5 lg:col-span-4 lg:max-h-[calc(100vh-14.5rem)]">
          <div className="mb-3 flex shrink-0 items-center justify-between gap-2 border-b border-tg-border pb-3">
            <span className="font-mono-label text-tg-textMuted">
              RECOMMENDED ACTIONS & DEVICES
            </span>
            {selectedIncident && (
              <StatusBadge tone="coral">{selectedIncident.recommendedLevel} SAFE MOVE</StatusBadge>
            )}
          </div>

          {!selectedIncident ? (
            <div className="flex flex-1 items-center justify-center">
              <EmptyState
                title="No recommended move"
                description="Select an active incident to inspect safe containment options."
              />
            </div>
          ) : (
            <>
              <div className="flex-1 space-y-4 overflow-y-auto pr-1">
                {/* Recommended Playbook Card */}
                <div className="rounded-inner border border-tg-coral/35 bg-tg-surface2/80 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-tg-coral">
                      {selectedIncident.recommendedPlaybookName}
                    </span>
                  </div>
                  <p className="mt-2 text-[12px] leading-[19px] text-tg-textSecondary">
                    {selectedIncident.recommendationReason}
                  </p>

                  {/* L0-L5 Safety Gate Ladder */}
                  <div className="mt-3.5 grid grid-cols-6 gap-1.5">
                    {ladderEvaluation.map((stage) => (
                      <div
                        key={stage.level}
                        title={`${stage.level}: ${stage.name}${!stage.allowed ? ' (Locked)' : ''}`}
                        className={cn(
                          'flex h-7 items-center justify-center rounded-full border font-mono text-[10px] font-semibold',
                          stage.isRecommended
                            ? 'border-tg-coral bg-tg-coral text-tg-bg'
                            : !stage.allowed
                              ? 'tg-hatched border-tg-borderStrong text-tg-textMuted'
                              : 'border-tg-borderStrong bg-tg-bg/60 text-tg-textSecondary',
                        )}
                      >
                        {stage.level}
                      </div>
                    ))}
                  </div>

                  {/* Safety Restrictions */}
                  {selectedIncident.safetyRestrictions.length > 0 && (
                    <div className="mt-3 space-y-1.5">
                      {selectedIncident.safetyRestrictions.map((rule) => (
                        <div
                          key={rule}
                          className="flex items-start gap-2 text-[11px] text-tg-amber"
                        >
                          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span>{rule}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Affected & Related Ward Devices */}
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-tg-textMuted">
                      AFFECTED & WARD DEVICES ({affectedDevices.length})
                    </span>
                  </div>

                  <div className="space-y-2">
                    {affectedDevices.map((dev) => {
                      const isPrimary = dev.id === selectedIncident.deviceId;
                      return (
                        <button
                          key={dev.id}
                          type="button"
                          onClick={() => navigate(`/app/devices/${dev.id}`)}
                          className={cn(
                            'flex w-full items-center justify-between gap-3 rounded-inner border px-3 py-2.5 text-left transition-colors',
                            isPrimary
                              ? 'border-tg-coral/50 bg-tg-coral/10'
                              : 'border-tg-border bg-tg-surface2/50 hover:border-tg-borderStrong',
                          )}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-[12px] font-semibold text-tg-text">
                                {dev.name}
                              </span>
                              {isPrimary && (
                                <span className="rounded-full bg-tg-coral/20 px-1.5 py-0.5 font-mono text-[9px] text-tg-coral">
                                  TARGET
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 truncate font-mono text-[10px] text-tg-textMuted">
                              {dev.ipAddress} · {dev.department} · {dev.currentReqPerMin} req/m
                            </p>
                          </div>

                          <div className="shrink-0 text-right">
                            <StatusBadge
                              tone={
                                dev.riskScore >= 100
                                  ? 'coral'
                                  : dev.riskScore >= 45
                                    ? 'amber'
                                    : 'mint'
                              }
                            >
                              Risk {dev.riskScore}
                            </StatusBadge>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Footer Action Row */}
              <div className="mt-4 grid shrink-0 grid-cols-2 gap-2.5 border-t border-tg-border pt-3">
                <button
                  type="button"
                  onClick={() => setConfirmOpen(true)}
                  disabled={selectedIncident.status === 'contained'}
                  className={cn(
                    'flex h-10 items-center justify-center gap-1.5 rounded-full px-4 text-[12px] font-semibold transition-opacity',
                    selectedIncident.status === 'contained'
                      ? 'border border-tg-mint/40 bg-tg-mint/10 text-tg-mint opacity-80'
                      : 'bg-tg-coral text-tg-bg hover:opacity-90',
                  )}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>
                    {selectedIncident.status === 'contained'
                      ? `${selectedIncident.recommendedLevel} Applied`
                      : `Apply ${selectedIncident.recommendedLevel}`}
                  </span>
                </button>
                <Link
                  to="/app/devices"
                  className="flex h-10 items-center justify-center rounded-full border border-tg-borderStrong bg-tg-surface2 px-4 text-[12px] font-medium text-tg-text hover:border-tg-mint/45"
                >
                  Open Ward Map
                </Link>
              </div>
            </>
          )}
        </section>
      </div>

      {selectedIncident && (
        <ConfirmationDialog
          open={confirmOpen}
          title={`Apply ${selectedIncident.recommendedLevel} to ${selectedIncident.deviceName}`}
          description={selectedIncident.recommendationReason}
          confirmLabel={`Execute ${selectedIncident.recommendedLevel} (Simulated)`}
          tone="danger"
          details={[
            `Incident: ${selectedIncident.id} (Risk ${selectedIncident.riskScore})`,
            `Target Device: ${selectedIncident.deviceName} · Tier ${selectedIncident.safetyTier}`,
            'Reversible via Rollback and recorded in the SHA-256 audit chain.',
          ]}
          onCancel={() => setConfirmOpen(false)}
          onConfirm={() => void handleApplyRecommended()}
        />
      )}
    </div>
  );
}
