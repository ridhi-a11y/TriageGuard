import { Download, RotateCcw, ShieldCheck, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { EmptyState } from '@/components/common/EmptyState';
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
  const verifyAuditLogs = useSystemStore((s) => s.verifyAuditLogs);
  const addToast = useSystemStore((s) => s.addToast);
  const { rollbackAuditRecord } = useSimulation();

  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const [deviceFilter, setDeviceFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  const deviceOptions = useMemo(
    () => Array.from(new Set(auditLogs.map((l) => l.deviceName))).sort(),
    [auditLogs],
  );

  const orderedLogs = useMemo(() => [...auditLogs].reverse(), [auditLogs]);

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
    () => auditLogs.find((l) => l.id === selectedId) ?? null,
    [auditLogs, selectedId],
  );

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

  return (
    <div className="space-y-5">
      <PageHeader
        className="mb-0"
        eyebrow="HASH-CHAINED, TAMPER-EVIDENT"
        title="Every action links to the one before it."
        subtitle="Change one record and every hash after it breaks."
        actions={
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex h-9 items-center gap-2 rounded-full border border-tg-borderStrong bg-tg-surface px-4 text-[12px] font-medium text-tg-textSecondary hover:text-tg-text"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        }
      />

      {/* Chain Verification Status Pills */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => void handleVerifyChain()}
          disabled={verifying}
          className={cn(
            'inline-flex h-8 items-center gap-1.5 rounded-full border px-3.5 font-mono text-[11px] font-medium uppercase tracking-[0.08em] transition-colors',
            auditChainVerified === true
              ? 'border-tg-mint/45 bg-tg-mint/12 text-tg-mint'
              : auditChainVerified === false
                ? 'border-tg-coral/50 bg-tg-coral/15 text-tg-coral'
                : 'border-tg-borderStrong bg-tg-surface text-tg-text hover:border-tg-mint',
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

        <span className="inline-flex h-8 items-center rounded-full border border-tg-border bg-tg-surface px-3.5 font-mono text-[11px] uppercase tracking-[0.08em] text-tg-textSecondary">
          {filteredLogs.length} SHOWN OF {auditLogs.length}
        </span>
      </div>

      {/* Filters */}
      <SearchFilter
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

      {/* Vertical Chain of Linked Blocks */}
      {filteredLogs.length === 0 ? (
        <div className="rounded-card border border-tg-border bg-tg-surface p-6">
          <EmptyState
            title="No audit blocks match these filters"
            description="Clear the search query or action filter to view the cryptographic ledger."
          />
        </div>
      ) : (
        <div className="relative space-y-3">
          {filteredLogs.map((log, idx) => {
            const isSelected = selectedId === log.id;
            const isHead = idx === 0;
            const shortCurr = `#${log.hash.slice(0, 4)}`;
            const shortPrev = log.previousHash.slice(0, 4);

            return (
              <div key={log.id} className="relative">
                {idx < filteredLogs.length - 1 && (
                  <div
                    aria-hidden="true"
                    className="absolute left-8 -bottom-3 h-3 w-px bg-tg-borderStrong"
                  />
                )}
                <button
                  type="button"
                  onClick={() => setSelectedId(log.id)}
                  style={{ animationDelay: `${Math.min(idx * 25, 180)}ms` }}
                  className={cn(
                    'animate-tg-fade-up flex w-full flex-wrap items-center justify-between gap-4 rounded-card border px-5 py-4 text-left transition-colors',
                    isSelected
                      ? 'border-tg-mint/70 bg-tg-mint/10'
                      : isHead && auditChainVerified !== false
                        ? 'border-tg-mint/45 bg-tg-surface hover:bg-tg-surface2/70'
                        : log.integrityStatus === 'tampered'
                          ? 'border-tg-coral/60 bg-tg-surface'
                          : 'border-tg-border bg-tg-surface hover:border-tg-mint/45 hover:bg-tg-surface2/60',
                  )}
                >
                  <div className="flex flex-wrap items-center gap-5 min-w-0">
                    <span className="font-mono text-[12px] text-tg-textMuted">
                      {formatTime(log.timestamp)}
                    </span>

                    <div className="min-w-0">
                      <div className="text-[14px] font-semibold text-tg-text">
                        {log.action} · {log.deviceName}
                      </div>
                      <div className="mt-0.5 text-[12px] text-tg-textSecondary">
                        {log.performedBy} · {log.actorType}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono text-[12px] text-tg-mint">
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

      {/* Right-side Audit Detail Drawer */}
      {selectedRecord && (
        <div className="fixed inset-0 z-50 flex justify-end bg-tg-bg/75 backdrop-blur-[2px]">
          <div
            className="fixed inset-0"
            onClick={() => setSelectedId(null)}
          />
          <div
            role="dialog"
            aria-modal="true"
            className="relative z-10 h-full w-full max-w-[480px] overflow-y-auto border-l border-tg-borderStrong bg-tg-surface p-6"
          >
            <div className="flex items-start justify-between gap-3 border-b border-tg-border pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[12px] text-tg-mint">{selectedRecord.id}</span>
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
                <h3 className="mt-1.5 font-display text-[22px] font-medium text-tg-text">
                  {selectedRecord.action}
                </h3>
                <p className="mt-0.5 text-[12px] text-tg-textSecondary">
                  {selectedRecord.deviceName} · {formatDateTime(selectedRecord.timestamp)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-tg-border text-tg-textMuted hover:bg-tg-surface2 hover:text-tg-text"
                aria-label="Close audit drawer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div className="rounded-inner border border-tg-border bg-tg-surface2 p-4 space-y-2 text-[12px]">
                <div className="font-mono-label text-tg-textMuted">ACTION DETAILS</div>
                <p className="text-tg-text">{selectedRecord.reason}</p>
                <div className="flex justify-between pt-2 border-t border-tg-border">
                  <span className="text-tg-textMuted">Performed by</span>
                  <span className="text-tg-text">{selectedRecord.performedBy}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-inner border border-tg-border bg-tg-surface2 p-3.5">
                  <div className="font-mono-label text-tg-textMuted">PREVIOUS STATE</div>
                  <pre className="mt-2 whitespace-pre-wrap font-mono text-[11px] text-tg-textSecondary">
                    {JSON.stringify(selectedRecord.previousState, null, 2)}
                  </pre>
                </div>
                <div className="rounded-inner border border-tg-border bg-tg-surface2 p-3.5">
                  <div className="font-mono-label text-tg-mint">NEW STATE</div>
                  <pre className="mt-2 whitespace-pre-wrap font-mono text-[11px] text-tg-text">
                    {JSON.stringify(selectedRecord.newState, null, 2)}
                  </pre>
                </div>
              </div>

              <div className="rounded-inner border border-tg-border bg-tg-surface2 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono-label text-tg-textMuted">SHA-256 LINKAGE</span>
                  <StatusBadge
                    tone={
                      selectedRecord.integrityStatus === 'verified'
                        ? 'mint'
                        : selectedRecord.integrityStatus === 'tampered'
                          ? 'coral'
                          : 'neutral'
                    }
                  >
                    {selectedRecord.integrityStatus === 'verified'
                      ? 'Chain verified'
                      : selectedRecord.integrityStatus === 'tampered'
                        ? 'Tampered'
                        : 'Unverified'}
                  </StatusBadge>
                </div>
                <div>
                  <div className="font-mono text-[10px] uppercase text-tg-textMuted">
                    Previous Hash
                  </div>
                  <div className="mt-0.5 break-all font-mono text-[11px] text-tg-textSecondary">
                    {selectedRecord.previousHash}
                  </div>
                </div>
                <div>
                  <div className="font-mono text-[10px] uppercase text-tg-textMuted">
                    Record Hash
                  </div>
                  <div className="mt-0.5 break-all font-mono text-[11px] text-tg-mint">
                    {selectedRecord.hash}
                  </div>
                </div>
              </div>

              {selectedRecord.reversible &&
                selectedRecord.status === 'success' &&
                !selectedRecord.rolledBackByActionId && (
                  <button
                    type="button"
                    onClick={() => void rollbackAuditRecord(selectedRecord.id)}
                    className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full border border-tg-amber/50 bg-tg-amber/12 text-[13px] font-semibold text-tg-amber hover:bg-tg-amber/20"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Roll back this action
                  </button>
                )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
