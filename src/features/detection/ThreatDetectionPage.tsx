import { Activity, ShieldAlert, ShieldCheck, Target } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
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
import { CountUp } from '@/components/common/CountUp';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingState } from '@/components/common/LoadingState';
import { SearchFilter } from '@/components/common/SearchFilter';
import { StatusBadge } from '@/components/common/StatusBadge';
import { PageHeader } from '@/components/layout/PageHeader';
import { useDashboardStore } from '@/store/dashboardStore';
import { cn, formatRelativeTime } from '@/utils/formatters';

interface CrossingDotProps {
  cx?: number;
  cy?: number;
  index?: number;
  crossingIndex: number;
}

function CusumCrossingDot({ cx, cy, index, crossingIndex }: CrossingDotProps) {
  if (typeof cx !== 'number' || typeof cy !== 'number' || index !== crossingIndex) {
    return null;
  }
  return (
    <g>
      <circle
        cx={cx}
        cy={cy}
        r={11}
        fill="#FF5A3C"
        fillOpacity={0.22}
        style={{ transformOrigin: `${cx}px ${cy}px` }}
        className="animate-tg-pulse-dot"
      />
      <circle cx={cx} cy={cy} r={4.5} fill="#FF5A3C" stroke="#0B0F0E" strokeWidth={1.5} />
    </g>
  );
}

export function ThreatDetectionPage() {
  const events = useDashboardStore((s) => s.events);
  const cusumSeries = useDashboardStore((s) => s.cusumSeries);
  const suspiciousDestinations = useDashboardStore((s) => s.suspiciousDestinations);

  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('all');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [fpFilter, setFpFilter] = useState('all');

  const crossingIndex = useMemo(
    () => cusumSeries.findIndex((p) => p.cusumValue >= p.threshold),
    [cusumSeries],
  );

  const chartData = useMemo(
    () =>
      cusumSeries.map((pt) => ({
        ...pt,
        baselineNormalized: 2.0,
      })),
    [cusumSeries],
  );

  const crossingPoint = crossingIndex >= 0 ? cusumSeries[crossingIndex] : null;
  const stepsSinceCrossing =
    crossingIndex >= 0 ? Math.max(1, (cusumSeries.length - crossingIndex) * 3) : null;

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((e) => {
      if (methodFilter !== 'all' && e.detectionMethod !== methodFilter) return false;
      if (severityFilter !== 'all' && e.severity !== severityFilter) return false;
      if (fpFilter === 'fp' && !e.isFalsePositive) return false;
      if (fpFilter === 'confirmed' && (e.isFalsePositive || !e.linkedIncidentId)) return false;
      if (
        q &&
        !e.deviceName.toLowerCase().includes(q) &&
        !e.ruleName.toLowerCase().includes(q) &&
        !e.destinationIp.toLowerCase().includes(q) &&
        !e.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [events, fpFilter, methodFilter, search, severityFilter]);

  const detectionAnalytics = useMemo(() => {
    const confirmed = events.filter((e) => !e.isFalsePositive).length;
    const falsePositives = events.filter((e) => e.isFalsePositive).length;
    const peakDrift = Math.max(0, ...cusumSeries.map((p) => p.cusumValue));

    const ruleHits = events.filter((e) => e.detectionMethod === 'rule').length;
    const cusumHits = events.filter((e) => e.detectionMethod === 'cusum').length;
    const corrHits = events.filter((e) => e.detectionMethod === 'correlation').length;

    const deviceTargetCounts = new Map<string, { name: string; count: number; maxSev: string }>();
    for (const evt of events) {
      if (evt.isFalsePositive) continue;
      const cur = deviceTargetCounts.get(evt.deviceName) ?? {
        name: evt.deviceName,
        count: 0,
        maxSev: evt.severity,
      };
      cur.count += 1;
      deviceTargetCounts.set(evt.deviceName, cur);
    }

    const targetedDevices = Array.from(deviceTargetCounts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 4);

    const activeRules = Array.from(
      new Set(events.filter((e) => !e.isFalsePositive).map((e) => e.ruleName)),
    ).slice(0, 4);

    const blockedThreats = suspiciousDestinations.filter((d) => d.blocked);

    return {
      total: events.length,
      confirmed,
      falsePositives,
      peakDrift,
      ruleHits,
      cusumHits,
      corrHits,
      targetedDevices,
      activeRules,
      blockedThreats,
    };
  }, [cusumSeries, events, suspiciousDestinations]);

  const latestThreshold = cusumSeries[0]?.threshold ?? 12;

  if (events.length === 0 && cusumSeries.length === 0) {
    return <LoadingState label="Initializing CUSUM drift & rule engine..." />;
  }

  return (
    <div className="flex flex-1 flex-col gap-5">
      <PageHeader
        className="mb-0"
        eyebrow="RULES + STATISTICS, BOTH EXPLAINABLE"
        title="See the drift before the rule fires."
        subtitle="CUSUM accumulates small deviations from baseline. When the curve crosses the line, you see exactly why."
      />

      {/* Row 1: 4 Equal KPI Summary Cards */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-4">
          <div className="font-mono-label text-tg-textMuted">TELEMETRY SIGNALS</div>
          <div className="mt-2 font-display text-[30px] font-medium leading-none text-tg-text">
            <CountUp value={detectionAnalytics.total} />
          </div>
          <div className="mt-2 text-[11px] text-tg-textSecondary">
            Rule, CUSUM & correlation hits
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-4">
          <div className="font-mono-label text-tg-textMuted">CONFIRMED THREATS</div>
          <div className="mt-2 font-display text-[30px] font-medium leading-none text-tg-coral">
            <CountUp value={detectionAnalytics.confirmed} />
          </div>
          <div className="mt-2 text-[11px] text-tg-textSecondary">
            Linked to active investigations
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-4">
          <div className="font-mono-label text-tg-textMuted">FALSE POSITIVES CLEARED</div>
          <div className="mt-2 font-display text-[30px] font-medium leading-none text-tg-mint">
            <CountUp value={detectionAnalytics.falsePositives} />
          </div>
          <div className="mt-2 text-[11px] text-tg-textSecondary">
            Verified benign clinical bursts
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-4">
          <div className="font-mono-label text-tg-textMuted">CUSUM PEAK DRIFT</div>
          <div className="mt-2 font-display text-[30px] font-medium leading-none text-tg-amber">
            {detectionAnalytics.peakDrift.toFixed(1)}
          </div>
          <div className="mt-2 text-[11px] text-tg-textSecondary">
            Threshold {latestThreshold}.0 σ-units
          </div>
        </div>
      </section>

      {/* Row 2: Main 12-Col Symmetric Grid (equal column bottoms, responsive chart & scroll feed) */}
      <section className="grid flex-1 grid-cols-1 gap-5 lg:grid-cols-12 lg:items-stretch">
        {/* LEFT (7 cols): CUSUM Hero Chart + Rule/Target Sub-Modules */}
        <div className="flex flex-col gap-5 lg:col-span-7">
          {/* CUSUM Chart Card (flex-1 so chart fills available height) */}
          <div className="flex flex-1 flex-col rounded-card border border-tg-border bg-tg-surface p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="font-mono-label text-tg-coral">
                  THRESHOLD {latestThreshold}
                </span>
                <span className="font-mono-label text-tg-textMuted">
                  BASELINE {cusumSeries[0]?.baseline ?? 100} REQ/MIN
                </span>
              </div>

              {crossingPoint && stepsSinceCrossing !== null && (
                <StatusBadge tone="coral" dot pulse>
                  Crossed {stepsSinceCrossing} min ago · {crossingPoint.deviceName}
                </StatusBadge>
              )}
            </div>

            <div className="min-h-[260px] flex-1 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 14, right: 16, left: -18, bottom: 0 }}>
                  <CartesianGrid stroke="#1E2623" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="time"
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
                    y={latestThreshold}
                    stroke="#FF5A3C"
                    strokeDasharray="4 4"
                    strokeOpacity={0.9}
                  />
                  <Line
                    type="monotone"
                    dataKey="baselineNormalized"
                    name="Baseline drift (0σ)"
                    stroke="#8F9A94"
                    strokeWidth={1.3}
                    strokeDasharray="3 3"
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="cusumValue"
                    name="CUSUM drift"
                    stroke="#7CF2C0"
                    strokeWidth={2.5}
                    dot={(dotProps) => (
                      <CusumCrossingDot
                        key={`cusum-${dotProps.index}`}
                        cx={dotProps.cx}
                        cy={dotProps.cy}
                        index={dotProps.index}
                        crossingIndex={crossingIndex}
                      />
                    )}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Sub-Row (3 equal compact cards under CUSUM chart) */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3 items-stretch">
            {/* Detection Engine & Rule Status */}
            <div className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-4">
              <div>
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-mono-label text-tg-textMuted">
                    <Activity className="h-3.5 w-3.5 text-tg-mint" />
                    ENGINE STATUS
                  </span>
                  <StatusBadge tone="mint">ACTIVE</StatusBadge>
                </div>
                <div className="space-y-1.5 text-[11px]">
                  <div className="flex items-center justify-between rounded-inner border border-tg-border bg-tg-surface2/60 px-2.5 py-1.5">
                    <span className="text-tg-textSecondary">Signature Rules</span>
                    <span className="font-mono font-semibold text-tg-text">
                      {detectionAnalytics.ruleHits} hits
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-inner border border-tg-border bg-tg-surface2/60 px-2.5 py-1.5">
                    <span className="text-tg-textSecondary">CUSUM Drift</span>
                    <span className="font-mono font-semibold text-tg-mint">
                      {detectionAnalytics.cusumHits} hits
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-inner border border-tg-border bg-tg-surface2/60 px-2.5 py-1.5">
                    <span className="text-tg-textSecondary">Correlation</span>
                    <span className="font-mono font-semibold text-tg-amber">
                      {detectionAnalytics.corrHits} hits
                    </span>
                  </div>
                </div>
              </div>
              <div className="mt-2.5 font-mono text-[10px] text-tg-textMuted">
                {detectionAnalytics.activeRules.length} active rule families firing
              </div>
            </div>

            {/* Most Targeted Devices */}
            <div className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-4">
              <div>
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-mono-label text-tg-textMuted">
                    <Target className="h-3.5 w-3.5 text-tg-coral" />
                    TARGETED DEVICES
                  </span>
                  <span className="font-mono text-[10px] text-tg-coral">TOP HITS</span>
                </div>
                <div className="space-y-1.5 text-[11px]">
                  {detectionAnalytics.targetedDevices.slice(0, 3).map((d) => (
                    <div
                      key={d.name}
                      className="flex items-center justify-between rounded-inner border border-tg-border bg-tg-surface2/60 px-2.5 py-1.5"
                    >
                      <span className="font-medium text-tg-text">{d.name}</span>
                      <span className="font-mono text-tg-coral">{d.count} alerts</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="mt-2.5 font-mono text-[10px] text-tg-textMuted">
                Ranked by confirmed anomalies
              </div>
            </div>

            {/* Top Attacker Sources & Blocked Threats */}
            <div className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-4">
              <div>
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-mono-label text-tg-textMuted">
                    <ShieldAlert className="h-3.5 w-3.5 text-tg-amber" />
                    TOP ATTACK SOURCES
                  </span>
                  <span className="font-mono text-[10px] text-tg-mint">
                    {detectionAnalytics.blockedThreats.length} BLOCKED
                  </span>
                </div>
                <div className="space-y-1.5 text-[11px]">
                  {suspiciousDestinations.slice(0, 3).map((dest) => (
                    <div
                      key={dest.ip}
                      className="flex items-center justify-between gap-2 rounded-inner border border-tg-border bg-tg-surface2/60 px-2.5 py-1.5"
                    >
                      <span className="truncate font-mono text-tg-text">{dest.ip}</span>
                      <StatusBadge tone={dest.blocked ? 'mint' : 'coral'}>
                        {dest.blocked ? 'Blocked' : `${dest.hitCount} hits`}
                      </StatusBadge>
                    </div>
                  ))}
                </div>
              </div>
              <div className="mt-2.5 font-mono text-[10px] text-tg-textMuted">
                Egress threat-intel matches
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT (5 cols): Event Feed + Filters in Matched-Height Card */}
        <section className="flex min-h-[540px] flex-col rounded-card border border-tg-border bg-tg-surface p-5 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <span className="font-mono-label text-tg-textMuted">DETECTION EVENT FEED</span>
            <span className="font-mono text-[11px] text-tg-textSecondary">
              {filteredEvents.length} OF {events.length} SIGNALS
            </span>
          </div>

          <SearchFilter
            className="mb-3"
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Filter rule, device, or IP..."
            filters={[
              {
                key: 'method',
                label: 'Method',
                value: methodFilter,
                onChange: setMethodFilter,
                options: [
                  { label: 'All Methods', value: 'all' },
                  { label: 'Rule', value: 'rule' },
                  { label: 'CUSUM', value: 'cusum' },
                  { label: 'Correlation', value: 'correlation' },
                ],
              },
              {
                key: 'severity',
                label: 'Severity',
                value: severityFilter,
                onChange: setSeverityFilter,
                options: [
                  { label: 'All Severities', value: 'all' },
                  { label: 'Critical', value: 'critical' },
                  { label: 'High', value: 'high' },
                  { label: 'Medium', value: 'medium' },
                  { label: 'Low', value: 'low' },
                ],
              },
              {
                key: 'fp',
                label: 'Status',
                value: fpFilter,
                onChange: setFpFilter,
                options: [
                  { label: 'All Signals', value: 'all' },
                  { label: 'Confirmed Incidents', value: 'confirmed' },
                  { label: 'False Positives', value: 'fp' },
                ],
              },
            ]}
          />

          <div className="flex flex-1 min-h-0 flex-col overflow-y-auto rounded-inner border border-tg-border bg-tg-bg/40">
            {filteredEvents.length === 0 ? (
              <div className="flex flex-1 items-center justify-center p-6">
                <EmptyState
                  title="No detection signals match these filters"
                  description="Reset the engine or severity filter to inspect incoming rules and CUSUM drift."
                />
              </div>
            ) : (
              <div className="divide-y divide-tg-border">
                {filteredEvents.map((evt) => (
                  <div
                    key={evt.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-tg-surface2/60"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <span
                        className={cn(
                          'mt-1.5 h-2 w-2 shrink-0 rounded-full',
                          evt.isFalsePositive
                            ? 'bg-tg-mint'
                            : evt.severity === 'critical'
                              ? 'bg-tg-coral'
                              : 'bg-tg-amber',
                        )}
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[12px] font-semibold text-tg-text">
                            {evt.ruleName}
                          </span>
                          {evt.isFalsePositive && (
                            <StatusBadge tone="mint">False Positive</StatusBadge>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-[12px] text-tg-textSecondary">
                          {evt.deviceName} → {evt.destinationIp}:{evt.port} ·{' '}
                          {formatRelativeTime(evt.timestamp)}
                        </p>
                        {evt.linkedIncidentId && !evt.isFalsePositive && (
                          <Link
                            to={`/app/incidents/${evt.linkedIncidentId}`}
                            className="mt-1 inline-block font-mono text-[10px] text-tg-coral hover:underline"
                          >
                            Linked to {evt.linkedIncidentId} →
                          </Link>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span className="rounded-full border border-tg-borderStrong bg-tg-surface2 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-tg-textSecondary">
                        {evt.detectionMethod}
                      </span>
                      <span className="font-mono text-[12px] font-medium text-tg-text tabular-nums">
                        {evt.confidence.toFixed(2)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-tg-border pt-3 font-mono text-[10px] text-tg-textMuted">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-tg-mint" />
              RULE + CUSUM DUAL CORRELATION
            </span>
            <span>
              PRECISION:{' '}
              {Math.round(
                (detectionAnalytics.confirmed / Math.max(1, detectionAnalytics.total)) * 100,
              )}
              %
            </span>
          </div>
        </section>
      </section>
    </div>
  );
}
