import {
  Activity,
  Download,
  Lock,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { CountUp } from '@/components/common/CountUp';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingState } from '@/components/common/LoadingState';
import { SearchFilter } from '@/components/common/SearchFilter';
import { StatusBadge } from '@/components/common/StatusBadge';
import { PageHeader } from '@/components/layout/PageHeader';
import { useSimulation } from '@/hooks/useSimulation';
import { useSystemStore } from '@/store/systemStore';
import type { AuditLogRecord } from '@/types/playbook';
import { cn, formatDateTime, formatTime } from '@/utils/formatters';

function formatStateShort(s: AuditLogRecord['previousState']): string {
  const parts: string[] = [s.vlan];
  if (s.bandwidthLimitKbps) parts.push(`${s.bandwidthLimitKbps}Kbps`);
  if (s.blockedIps.length > 0) parts.push(`Block:${s.blockedIps.length}`);
  if (s.allowlistOnly) parts.push('Allowlist');
  if (s.isolated) parts.push('Isolated');
  return parts.join(' · ');
}

export function AuditLogsPage() {
  const auditLogs = useSystemStore((s) => s.auditLogs);
  const auditChainVerified = useSystemStore((s) => s.auditChainVerified);
  const safetyEvents = useSystemStore((s) => s.safetyEvents);
  const verifyAuditLogs = useSystemStore((s) => s.verifyAuditLogs);
  const addToast = useSystemStore((s) => s.addToast);
  const { rollbackAuditRecord } = useSimulation();

  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const [deviceFilter, setDeviceFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  const orderedLogs = useMemo(() => [...auditLogs].reverse(), [auditLogs]);

  useEffect(() => {
    if (orderedLogs.length > 0 && (!selectedId || !auditLogs.some((l) => l.id === selectedId))) {
      setSelectedId(orderedLogs[0].id);
    }
  }, [auditLogs, orderedLogs, selectedId]);

  const deviceOptions = useMemo(
    () => Array.from(new Set(auditLogs.map((l) => l.deviceName))).sort(),
    [auditLogs],
  );

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = Date.now();
    return orderedLogs.filter((log) => {
      if (actionFilter !== 'all' && log.status !== actionFilter) return false;
      if (deviceFilter !== 'all' && log.deviceName !== deviceFilter) return false;
      if (dateFilter !== 'all') {
        const ageHours = (now - new Date(log.timestamp).getTime()) / 3_600_000;
        if (dateFilter === '1h' && ageHours > 1) return false;
        if (dateFilter === '24h' && ageHours > 24) return false;
      }
      if (
        q &&
        !log.id.toLowerCase().includes(q) &&
        !log.deviceName.toLowerCase().includes(q) &&
        !log.action.toLowerCase().includes(q) &&
        !log.performedBy.toLowerCase().includes(q) &&
        !log.hash.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [actionFilter, dateFilter, deviceFilter, orderedLogs, search]);

  const selectedRecord = useMemo(
    () =>
      auditLogs.find((l) => l.id === selectedId) ??
      filteredLogs[0] ??
      orderedLogs[0] ??
      null,
    [auditLogs, filteredLogs, orderedLogs, selectedId],
  );

  const stats = useMemo(() => {
    const blockedOrReversed = auditLogs.filter(
      (l) => l.status === 'blocked' || l.status === 'reversed',
    ).length;
    const actorsMap = new Map<string, { name: string; role: string; count: number }>();
    for (const log of auditLogs) {
      const existing = actorsMap.get(log.performedBy) ?? {
        name: log.performedBy,
        role: log.actorType,
        count: 0,
      };
      existing.count += 1;
      actorsMap.set(log.performedBy, existing);
    }
    const topActors = Array.from(actorsMap.values()).sort((a, b) => b.count - a.count);

    // 12-hour bucket heatmap leading up to current hour
    const nowHour = new Date().getHours();
    const buckets = Array.from({ length: 12 }, (_, idx) => {
      const hour = (nowHour - (11 - idx) + 24) % 24;
      return { hour, label: `${String(hour).padStart(2, '0')}h`, count: 0 };
    });
    for (const log of auditLogs) {
      const h = new Date(log.timestamp).getHours();
      const match = buckets.find((b) => b.hour === h);
      if (match) match.count += 1;
    }
    for (const evt of safetyEvents) {
      const h = new Date(evt.timestamp).getHours();
      const match = buckets.find((b) => b.hour === h);
      if (match) match.count += 1;
    }
    const maxBucket = Math.max(1, ...buckets.map((b) => b.count));

    const failedOrBlocked = [
      ...auditLogs
        .filter((l) => l.status === 'blocked' || l.status === 'reversed')
        .map((l) => ({
          id: l.id,
          title: `${l.action} · ${l.deviceName}`,
          status: l.status,
          time: formatTime(l.timestamp),
        })),
      ...safetyEvents
        .filter((e) => e.outcome === 'blocked' || e.outcome === 'paused')
        .slice(0, 3)
        .map((e) => ({
          id: e.id,
          title: `${e.controlTriggered} · ${e.deviceName}`,
          status: e.outcome,
          time: formatTime(e.timestamp),
        })),
    ].slice(0, 4);

    return {
      total: auditLogs.length,
      blockedOrReversed,
      actorCount: actorsMap.size,
      topActors,
      buckets,
      maxBucket,
      failedOrBlocked,
    };
  }, [auditLogs, safetyEvents]);

  const handleVerifyChain = async () => {
    setVerifying(true);
    try {
      const res = await verifyAuditLogs();
      addToast({
        title: res.allValid ? 'Chain Verified' : 'Chain Tampered',
        message: res.allValid
          ? `SHA-256 verification passed across all ${auditLogs.length} linked records.`
          : `${res.tamperedCount} record(s) failed cryptographic hash verification.`,
        variant: res.allValid ? 'success' : 'error',
      });
    } finally {
      setVerifying(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Timestamp',
      'Action ID',
      'Device',
      'Action',
      'Previous State',
      'New State',
      'Performed By',
      'Status',
      'Integrity Status',
      'SHA256 Hash',
    ];
    const rows = filteredLogs.map((l) => [
      l.timestamp,
      l.id,
      l.deviceName,
      `"${l.action.replace(/"/g, '""')}"`,
      `"${formatStateShort(l.previousState)}"`,
      `"${formatStateShort(l.newState)}"`,
      `"${l.performedBy}"`,
      l.status,
      l.integrityStatus,
      l.hash,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `triageguard-audit-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (auditLogs.length === 0) {
    return <LoadingState label="Verifying cryptographic audit chain..." />;
  }

  return (
    <div className="flex flex-1 flex-col gap-5">
      <PageHeader
        className="mb-0"
        eyebrow="HASH-CHAINED, TAMPER-EVIDENT LEDGER"
        title="Every action links to the one before it."
        subtitle="Change one record and every SHA-256 hash after it breaks. Inspect blocks, roll back reversible actions, or export the ledger."
        actions={
          <>
            <button
              type="button"
              onClick={() => void handleVerifyChain()}
              disabled={verifying}
              className={cn(
                'inline-flex h-9 items-center gap-1.5 rounded-full border px-4 font-mono text-[11px] font-medium uppercase tracking-[0.08em] transition-colors',
                auditChainVerified === true
                  ? 'border-tg-mint/55 bg-tg-mint/12 text-tg-mint'
                  : auditChainVerified === false
                    ? 'border-tg-coral/60 bg-tg-coral/15 text-tg-coral'
                    : 'border-tg-mint/45 bg-tg-surface text-tg-mint hover:bg-tg-mint/10',
              )}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              {verifying
                ? 'VERIFYING...'
                : auditChainVerified === true
                  ? 'CHAIN VERIFIED'
                  : auditChainVerified === false
                    ? 'TAMPERED'
                    : 'VERIFY CHAIN'}
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex h-9 items-center gap-2 rounded-full border border-tg-borderStrong bg-tg-surface px-4 text-[12px] font-medium text-tg-textSecondary hover:border-tg-mint/45 hover:text-tg-text"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </>
        }
      />

      {/* Row 1: 4 Equal KPI Summary Cards */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-4">
          <div className="font-mono-label text-tg-textMuted">CHAINED RECORDS</div>
          <div className="mt-2 font-display text-[30px] font-medium leading-none text-tg-text">
            <CountUp value={stats.total} />
          </div>
          <div className="mt-2 text-[11px] text-tg-textSecondary">SHA-256 linked blocks</div>
        </div>

        <div className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-4">
          <div className="font-mono-label text-tg-textMuted">CHAIN INTEGRITY</div>
          <div
            className={cn(
              'mt-2 font-display text-[28px] font-medium leading-none',
              auditChainVerified === false
                ? 'text-tg-coral'
                : auditChainVerified
                  ? 'text-tg-mint'
                  : 'text-tg-amber',
            )}
          >
            {auditChainVerified === false
              ? 'Tampered'
              : auditChainVerified
                ? 'Verified'
                : 'Pending Check'}
          </div>
          <div className="mt-2 text-[11px] text-tg-textSecondary">
            {auditChainVerified ? 'All hashes match genesis' : 'Click Verify Chain to audit'}
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-4">
          <div className="font-mono-label text-tg-textMuted">BLOCKED / REVERSED</div>
          <div className="mt-2 font-display text-[30px] font-medium leading-none text-tg-amber">
            <CountUp value={stats.blockedOrReversed} />
          </div>
          <div className="mt-2 text-[11px] text-tg-textSecondary">
            Safety-gate & rollback events
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-4">
          <div className="font-mono-label text-tg-textMuted">ACTIVE ACTORS</div>
          <div className="mt-2 font-display text-[30px] font-medium leading-none text-tg-mint">
            <CountUp value={stats.actorCount} />
          </div>
          <div className="mt-2 text-[11px] text-tg-textSecondary">
            Analysts, automation & gatekeeper
          </div>
        </div>
      </section>

      {/* Row 2: Main 12-Col Symmetric Grid (fills remaining viewport height) */}
      <section className="grid flex-1 grid-cols-1 gap-5 lg:grid-cols-12 lg:items-stretch">
        {/* LEFT (7 cols): Ledger Filters + Hash-Chained Blocks */}
        <div className="flex min-h-[520px] flex-col rounded-card border border-tg-border bg-tg-surface p-5 lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-label text-tg-textMuted">CRYPTOGRAPHIC ACTION LEDGER</span>
            <span className="font-mono text-[11px] text-tg-textSecondary">
              {filteredLogs.length} OF {auditLogs.length} BLOCKS
            </span>
          </div>

          <SearchFilter
            className="mb-4"
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search action, device, actor, or hash..."
            filters={[
              {
                key: 'date',
                label: 'Date Window',
                value: dateFilter,
                onChange: setDateFilter,
                options: [
                  { label: 'All Dates', value: 'all' },
                  { label: 'Last 1 Hour', value: '1h' },
                  { label: 'Last 24 Hours', value: '24h' },
                ],
              },
              {
                key: 'action',
                label: 'Status',
                value: actionFilter,
                onChange: setActionFilter,
                options: [
                  { label: 'All Outcomes', value: 'all' },
                  { label: 'Success', value: 'success' },
                  { label: 'Blocked', value: 'blocked' },
                  { label: 'Reversed', value: 'reversed' },
                ],
              },
              {
                key: 'device',
                label: 'Device',
                value: deviceFilter,
                onChange: setDeviceFilter,
                options: [
                  { label: 'All Devices', value: 'all' },
                  ...deviceOptions.map((d) => ({ label: d, value: d })),
                ],
              },
            ]}
          />

          <div className="flex flex-1 min-h-0 flex-col overflow-y-auto pr-1">
            {filteredLogs.length === 0 ? (
              <div className="flex flex-1 items-center justify-center rounded-inner border border-tg-border bg-tg-bg/40 p-6">
                <EmptyState
                  title="No audit blocks match these filters"
                  description="Clear the search query or outcome filter to view the cryptographic ledger."
                />
              </div>
            ) : (
              <div className="relative space-y-2.5">
                {filteredLogs.map((log, idx) => {
                  const isSelected = selectedRecord?.id === log.id;
                  const shortCurr = `#${log.hash.slice(0, 6)}`;
                  const shortPrev = log.previousHash.slice(0, 6);

                  return (
                    <div key={log.id} className="relative">
                      {idx < filteredLogs.length - 1 && (
                        <div
                          aria-hidden="true"
                          className="absolute left-7 -bottom-2.5 h-2.5 w-px bg-tg-borderStrong"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => setSelectedId(log.id)}
                        className={cn(
                          'flex w-full flex-wrap items-center justify-between gap-3 rounded-inner border px-4 py-3.5 text-left transition-colors',
                          isSelected
                            ? 'border-tg-mint/70 bg-tg-mint/10'
                            : log.integrityStatus === 'tampered'
                              ? 'border-tg-coral/60 bg-tg-surface2/50'
                              : 'border-tg-border bg-tg-surface2/40 hover:border-tg-mint/40 hover:bg-tg-surface2/80',
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-4">
                          <span className="shrink-0 font-mono text-[11px] text-tg-textMuted">
                            {formatTime(log.timestamp)}
                          </span>
                          <div className="min-w-0">
                            <div className="truncate text-[13px] font-semibold text-tg-text">
                              {log.action} · {log.deviceName}
                            </div>
                            <div className="mt-0.5 text-[11px] text-tg-textSecondary">
                              {log.performedBy} · {log.actorType}
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2.5">
                          <span className="font-mono text-[11px] text-tg-mint">
                            {shortCurr} ← {shortPrev}
                          </span>
                          <StatusBadge
                            tone={
                              log.status === 'success'
                                ? 'mint'
                                : log.status === 'blocked'
                                  ? 'amber'
                                  : 'coral'
                            }
                          >
                            {log.status}
                          </StatusBadge>
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Summary Footer */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-tg-border pt-3 font-mono text-[10px] text-tg-textMuted">
            <span>
              HEAD HASH:{' '}
              <span className="text-tg-mint">
                {orderedLogs[0]?.hash.slice(0, 16) ?? '—'}…
              </span>
            </span>
            <span>GENESIS ANCHOR: 00000000… · APPEND-ONLY LEDGER</span>
          </div>
        </div>

        {/* RIGHT (5 cols): Block Inspector + Bottom Analytics Grid */}
        <div className="flex flex-col gap-5 lg:col-span-5">
          {/* Selected Block Inspector */}
          <div className="flex flex-1 flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-5">
            {!selectedRecord ? (
              <div className="flex flex-1 items-center justify-center">
                <EmptyState
                  title="Select an audit record"
                  description="Click any block in the cryptographic ledger to inspect state diffs and SHA-256 hashes."
                />
              </div>
            ) : (
              <>
                <div className="space-y-3.5">
                  <div className="flex items-start justify-between gap-3 border-b border-tg-border pb-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] text-tg-mint">
                          {selectedRecord.id}
                        </span>
                        <StatusBadge
                          tone={
                            selectedRecord.status === 'success'
                              ? 'mint'
                              : selectedRecord.status === 'blocked'
                                ? 'amber'
                                : 'coral'
                          }
                        >
                          {selectedRecord.status}
                        </StatusBadge>
                      </div>
                      <h2 className="mt-1 truncate font-display text-[20px] font-medium text-tg-text">
                        {selectedRecord.action}
                      </h2>
                      <p className="text-[11px] text-tg-textSecondary">
                        {selectedRecord.deviceName} · {formatDateTime(selectedRecord.timestamp)}
                      </p>
                    </div>

                    <StatusBadge
                      tone={
                        selectedRecord.integrityStatus === 'verified'
                          ? 'mint'
                          : selectedRecord.integrityStatus === 'tampered'
                            ? 'coral'
                            : 'neutral'
                      }
                    >
                      {selectedRecord.integrityStatus}
                    </StatusBadge>
                  </div>

                  <p className="rounded-inner border border-tg-border bg-tg-surface2/60 p-3 text-[12px] leading-[18px] text-tg-textSecondary">
                    {selectedRecord.reason}
                  </p>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div className="rounded-inner border border-tg-border bg-tg-surface2/60 p-3">
                      <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-tg-textMuted">
                        PREVIOUS STATE
                      </div>
                      <div className="mt-1 font-mono text-[11px] text-tg-textSecondary">
                        {formatStateShort(selectedRecord.previousState)}
                      </div>
                    </div>
                    <div className="rounded-inner border border-tg-mint/30 bg-tg-surface2/60 p-3">
                      <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-tg-mint">
                        NEW STATE
                      </div>
                      <div className="mt-1 font-mono text-[11px] text-tg-text">
                        {formatStateShort(selectedRecord.newState)}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5 rounded-inner border border-tg-border bg-tg-bg/50 p-3 font-mono text-[10px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-tg-textMuted">PREV HASH</span>
                      <span className="truncate text-tg-textSecondary">
                        {selectedRecord.previousHash}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-tg-textMuted">RECORD HASH</span>
                      <span className="truncate text-tg-mint">{selectedRecord.hash}</span>
                    </div>
                  </div>
                </div>

                {selectedRecord.reversible &&
                selectedRecord.status === 'success' &&
                !selectedRecord.rolledBackByActionId ? (
                  <button
                    type="button"
                    onClick={() => void rollbackAuditRecord(selectedRecord.id)}
                    className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-full border border-tg-amber/50 bg-tg-amber/12 text-[12px] font-semibold text-tg-amber hover:bg-tg-amber/20"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Roll back this action
                  </button>
                ) : (
                  <div className="mt-4 flex items-center justify-between border-t border-tg-border pt-2.5 font-mono text-[10px] text-tg-textMuted">
                    <span className="inline-flex items-center gap-1.5">
                      <Lock className="h-3 w-3 text-tg-mint" />
                      {selectedRecord.rolledBackByActionId
                        ? `ROLLED BACK BY ${selectedRecord.rolledBackByActionId}`
                        : 'IMMUTABLE AUDIT RECORD'}
                    </span>
                    <span>{selectedRecord.performedBy}</span>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Bottom 2-Column Compact Modules: Hourly Heatmap + Top Actors / Blocked Actions */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 items-stretch">
            {/* Activity Heatmap by Hour */}
            <div className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-mono-label text-tg-textMuted">
                  <Activity className="h-3.5 w-3.5 text-tg-mint" />
                  HOURLY ACTIVITY
                </span>
                <span className="font-mono text-[10px] text-tg-mint">12H WINDOW</span>
              </div>

              <div className="grid grid-cols-6 gap-1.5 py-2">
                {stats.buckets.map((b) => {
                  const intensity = b.count / stats.maxBucket;
                  return (
                    <div
                      key={b.label}
                      title={`${b.label}: ${b.count} events`}
                      className={cn(
                        'flex flex-col items-center justify-center rounded-inner border py-2 font-mono text-[10px]',
                        b.count === 0
                          ? 'border-tg-border bg-tg-bg/60 text-tg-textMuted'
                          : intensity > 0.65
                            ? 'border-tg-mint/60 bg-tg-mint/25 text-tg-text'
                            : 'border-tg-mint/30 bg-tg-mint/10 text-tg-mint',
                      )}
                    >
                      <span className="font-semibold">{b.count}</span>
                      <span className="text-[8px] opacity-75">{b.label}</span>
                    </div>
                  );
                })}
              </div>

              <div className="font-mono text-[10px] text-tg-textMuted">
                Audit + guardrail events per hour
              </div>
            </div>

            {/* Top Actors & Blocked Actions */}
            <div className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-mono-label text-tg-textMuted">
                  <Users className="h-3.5 w-3.5 text-tg-amber" />
                  TOP ACTORS & BLOCKS
                </span>
                <span className="font-mono text-[10px] text-tg-amber">
                  {stats.failedOrBlocked.length} BLOCKED
                </span>
              </div>

              <div className="space-y-1.5">
                {stats.topActors.slice(0, 3).map((actor) => (
                  <div
                    key={actor.name}
                    className="flex items-center justify-between rounded-inner border border-tg-border bg-tg-surface2/50 px-2.5 py-1.5 text-[11px]"
                  >
                    <span className="truncate font-medium text-tg-text">{actor.name}</span>
                    <span className="font-mono text-[10px] text-tg-mint">{actor.count} acts</span>
                  </div>
                ))}
                {stats.failedOrBlocked.slice(0, 1).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-inner border border-tg-amber/35 bg-tg-amber/10 px-2.5 py-1.5 text-[10px]"
                  >
                    <span className="flex items-center gap-1 truncate text-tg-amber">
                      <ShieldAlert className="h-3 w-3 shrink-0" />
                      {item.title}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-2 font-mono text-[10px] text-tg-textMuted">
                Automation & analyst attribution
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
