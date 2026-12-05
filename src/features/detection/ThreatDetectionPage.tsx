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
import { EmptyState } from '@/components/common/EmptyState';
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

  const latestThreshold = cusumSeries[0]?.threshold ?? 12;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* LEFT (7 cols): Headline + CUSUM Hero Chart */}
        <section className="lg:col-span-7 space-y-5">
          <PageHeader
            className="mb-0"
            eyebrow="RULES + STATISTICS, BOTH EXPLAINABLE"
            title="See the drift before the rule fires."
            subtitle="CUSUM accumulates small deviations from baseline. When the curve crosses the line, you see exactly why."
          />

          <div className="rounded-card border border-tg-border bg-tg-surface p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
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

            <div className="h-[260px] w-full">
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
        </section>

        {/* RIGHT (5 cols): Event Feed + Filters */}
        <section className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="font-mono-label text-tg-textMuted">EVENT FEED</span>
            <span className="font-mono text-[11px] text-tg-textSecondary">
              {filteredEvents.length} EVENTS
            </span>
          </div>

          <SearchFilter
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

          {filteredEvents.length === 0 ? (
            <div className="rounded-card border border-tg-border bg-tg-surface p-6">
              <EmptyState
                title="No detection signals match these filters"
                description="Reset the engine or severity filter to inspect incoming rules and CUSUM drift."
              />
            </div>
          ) : (
            <div className="divide-y divide-tg-border overflow-hidden rounded-card border border-tg-border bg-tg-surface">
              {filteredEvents.map((evt, idx) => (
                <div
                  key={evt.id}
                  style={{ animationDelay: `${Math.min(idx * 25, 200)}ms` }}
                  className="animate-tg-fade-up flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-tg-surface2/60 transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0">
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
                      <p className="mt-0.5 text-[12px] text-tg-textSecondary truncate">
                        {evt.deviceName} → {evt.destinationIp}:{evt.port} ·{' '}
                        {formatRelativeTime(evt.timestamp)}
                      </p>
                      {evt.linkedIncidentId && !evt.isFalsePositive && (
                        <Link
                          to={`/incidents/${evt.linkedIncidentId}`}
                          className="mt-1 inline-block font-mono text-[10px] text-tg-coral hover:underline"
                        >
                          Linked to {evt.linkedIncidentId} →
                        </Link>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2.5">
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
        </section>
      </div>
    </div>
  );
}
