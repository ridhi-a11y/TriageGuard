import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CountUp } from '@/components/common/CountUp';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingState } from '@/components/common/LoadingState';
import { SearchFilter } from '@/components/common/SearchFilter';
import { StatusBadge } from '@/components/common/StatusBadge';
import { PageHeader } from '@/components/layout/PageHeader';
import { useIncidentStore } from '@/store/incidentStore';
import type { IncidentStatus } from '@/types/incident';
import { APP_CONFIG } from '@/utils/constants';
import { cn } from '@/utils/formatters';

type TabKey = 'all' | IncidentStatus;

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'open', label: 'Open' },
  { key: 'investigating', label: 'Investigating' },
  { key: 'contained', label: 'Contained' },
  { key: 'resolved', label: 'Resolved' },
];

export function IncidentQueuePage() {
  const navigate = useNavigate();
  const incidents = useIncidentStore((s) => s.incidents);
  const loading = useIncidentStore((s) => s.loading);

  const [activeTab, setActiveTab] = useState<TabKey>('all');
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [rippleIds, setRippleIds] = useState<Set<string>>(new Set());
  const seenIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (incidents.length === 0) return;
    if (seenIdsRef.current.size === 0) {
      seenIdsRef.current = new Set(incidents.map((i) => i.id));
      return;
    }
    const newlyAdded = incidents.filter((i) => !seenIdsRef.current.has(i.id)).map((i) => i.id);
    if (newlyAdded.length > 0) {
      newlyAdded.forEach((id) => seenIdsRef.current.add(id));
      setRippleIds(new Set(newlyAdded));
      const timer = window.setTimeout(() => setRippleIds(new Set()), 2400);
      return () => window.clearTimeout(timer);
    }
  }, [incidents]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...incidents]
      .sort((a, b) => b.riskScore - a.riskScore)
      .filter((inc) => {
        if (activeTab !== 'all' && inc.status !== activeTab) return false;
        if (severityFilter !== 'all' && inc.severity !== severityFilter) return false;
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
  }, [activeTab, incidents, search, severityFilter]);

  const orbitNodes = useMemo(() => {
    const cx = 300;
    const cy = 300;
    const placed: Array<{
      inc: (typeof filtered)[number];
      x: number;
      y: number;
      labelY: number;
      dotRadius: number;
      color: string;
      isCritical: boolean;
    }> = [];

    const total = Math.max(1, filtered.length);
    for (let idx = 0; idx < filtered.length; idx += 1) {
      const inc = filtered[idx];
      const r = 250 * (1 - Math.min(inc.riskScore, 130) / 150) + 30;
      const angleDeg = (idx * (360 / total) + 18) % 360;
      const rad = (angleDeg * Math.PI) / 180;
      const x = cx + r * Math.cos(rad);
      const y = cy + r * Math.sin(rad);
      const dotRadius = inc.safetyTier === 3 ? 10 : inc.safetyTier === 2 ? 8 : 6.5;
      const color =
        inc.riskScore >= APP_CONFIG.incidentThreshold
          ? '#FF5A3C'
          : inc.riskScore >= 55
            ? '#F2B84B'
            : '#7CF2C0';

      let labelY = y + 4;
      for (const prev of placed) {
        if (Math.abs(prev.x - x) < 95 && Math.abs(prev.labelY - labelY) < 16) {
          labelY = prev.labelY + (y >= cy ? 16 : -16);
        }
      }

      placed.push({
        inc,
        x,
        y,
        labelY,
        dotRadius,
        color,
        isCritical: inc.riskScore >= APP_CONFIG.incidentThreshold,
      });
    }
    return placed;
  }, [filtered]);

  const thresholdRadius = 250 * (1 - APP_CONFIG.incidentThreshold / 150) + 30;
  const midRadius = 250 * (1 - 50 / 150) + 30;
  const outerRadius = 280;

  const hoveredNode = orbitNodes.find((n) => n.inc.id === hoveredId) ?? null;

  if (loading && incidents.length === 0) {
    return <LoadingState label="Computing risk orbit..." />;
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
      {/* LEFT: SVG Risk Orbit */}
      <section className="lg:col-span-6 rounded-card border border-tg-border bg-tg-surface p-6">
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="font-mono-label text-tg-textMuted">
            RISK ORBIT · CLOSER TO CENTRE MEANS ACT SOONER
          </span>
          <span className="font-mono text-[11px] text-tg-textSecondary">
            {filtered.length} DEVICES
          </span>
        </div>

        <div className="relative mx-auto w-full max-w-[540px]">
          <svg
            viewBox="0 0 600 600"
            className="h-auto w-full"
            role="img"
            aria-label="Incident Risk Orbit"
          >
            {/* Outer & Mid Rings */}
            <circle
              cx={300}
              cy={300}
              r={outerRadius}
              fill="none"
              stroke="#1E2623"
              strokeWidth={1.2}
            />
            <circle
              cx={300}
              cy={300}
              r={midRadius}
              fill="none"
              stroke="#1E2623"
              strokeWidth={1.2}
            />

            {/* 100 Threshold Zone */}
            <circle
              cx={300}
              cy={300}
              r={thresholdRadius}
              fill="#FF5A3C"
              fillOpacity={0.07}
              stroke="#FF5A3C"
              strokeWidth={1.3}
              strokeDasharray="4 4"
            />
            <text
              x={300}
              y={300 - thresholdRadius - 10}
              textAnchor="middle"
              fill="#FF5A3C"
              fontSize="10.5"
              fontFamily="JetBrains Mono, monospace"
              letterSpacing="0.08em"
            >
              INCIDENT THRESHOLD {APP_CONFIG.incidentThreshold}
            </text>

            {/* Orbit Nodes */}
            {orbitNodes.map((node) => {
              const isHovered = hoveredId === node.inc.id;
              const isRippling = rippleIds.has(node.inc.id);
              const labelOnLeft = node.x > 430;
              return (
                <g
                  key={node.inc.id}
                  tabIndex={0}
                  role="button"
                  aria-label={`${node.inc.deviceName} risk ${node.inc.riskScore}, ${node.inc.detectionType}`}
                  className="cursor-pointer focus:outline-none"
                  onMouseEnter={() => setHoveredId(node.inc.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onFocus={() => setHoveredId(node.inc.id)}
                  onBlur={() => setHoveredId(null)}
                  onClick={() => navigate(`/incidents/${node.inc.id}`)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      navigate(`/incidents/${node.inc.id}`);
                    }
                  }}
                >
                  {(node.isCritical || isRippling) && (
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={node.dotRadius + 6}
                      fill="none"
                      stroke={node.color}
                      strokeWidth={1.5}
                      style={{ transformOrigin: `${node.x}px ${node.y}px` }}
                      className="animate-tg-pulse-ring"
                    />
                  )}
                  {isHovered && (
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={node.dotRadius + 5}
                      fill="none"
                      stroke="#E9E4D8"
                      strokeWidth={1.5}
                    />
                  )}
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={node.dotRadius}
                    fill={node.color}
                    stroke="#0B0F0E"
                    strokeWidth={1.5}
                  />
                  <text
                    x={labelOnLeft ? node.x - node.dotRadius - 8 : node.x + node.dotRadius + 8}
                    y={node.labelY}
                    textAnchor={labelOnLeft ? 'end' : 'start'}
                    fill={isHovered ? '#E9E4D8' : '#A9B2AD'}
                    fontSize="11.5"
                    fontFamily="Inter, sans-serif"
                    fontWeight={isHovered ? '600' : '500'}
                  >
                    {node.inc.deviceName} {node.inc.riskScore}
                  </text>
                </g>
              );
            })}
          </svg>

          {hoveredNode && (
            <div className="pointer-events-none absolute bottom-3 left-3 right-3 rounded-inner border border-tg-borderStrong bg-tg-surface2/95 px-4 py-2.5 backdrop-blur-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-semibold text-tg-text">
                  {hoveredNode.inc.deviceName} · {hoveredNode.inc.detectionType}
                </span>
                <span className="font-mono text-[12px] font-semibold text-tg-coral">
                  SCORE {hoveredNode.inc.riskScore} · TIER {hoveredNode.inc.safetyTier}
                </span>
              </div>
              <p className="mt-0.5 text-[11px] text-tg-textSecondary">
                Click to investigate · Recommended {hoveredNode.inc.recommendedLevel}
              </p>
            </div>
          )}
        </div>
      </section>

      {/* RIGHT: Headline + Filters + Ranked List */}
      <section className="lg:col-span-6 space-y-5">
        <PageHeader
          className="mb-0"
          title={
            <>
              Rank by real risk.{' '}
              <span className="block italic text-tg-mint">
                Act only as far as safety allows.
              </span>
            </>
          }
          subtitle="One ranked incident per device. Severity × confidence × tier weight, decayed over time."
        />

        {/* Status Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {TABS.map((tab) => {
            const count =
              tab.key === 'all'
                ? incidents.length
                : incidents.filter((i) => i.status === tab.key).length;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={cn(
                  'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12px] font-medium transition-colors',
                  active
                    ? 'border-tg-mint/60 bg-tg-mint/10 text-tg-mint'
                    : 'border-tg-border bg-tg-surface text-tg-textSecondary hover:border-tg-mint/40 hover:text-tg-text',
                )}
              >
                <span>{tab.label}</span>
                <span className="font-mono text-[10px] opacity-75">{count}</span>
              </button>
            );
          })}
        </div>

        <SearchFilter
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search device or incident..."
          filters={[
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
          ]}
        />

        {/* Ranked List */}
        {filtered.length === 0 ? (
          <div className="rounded-card border border-tg-border bg-tg-surface p-6">
            <EmptyState
              title="No incidents match this filter"
              description="Reset the severity filter or switch status tabs to inspect the ranked queue."
            />
          </div>
        ) : (
          <div className="divide-y divide-tg-border overflow-hidden rounded-card border border-tg-border bg-tg-surface">
            {filtered.map((inc, idx) => {
              const isHighlighted = hoveredId === inc.id;
              const scoreColor =
                inc.riskScore >= APP_CONFIG.incidentThreshold
                  ? 'text-tg-coral'
                  : inc.riskScore >= 55
                    ? 'text-tg-amber'
                    : 'text-tg-mint';

              return (
                <button
                  key={inc.id}
                  type="button"
                  onMouseEnter={() => setHoveredId(inc.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={() => navigate(`/incidents/${inc.id}`)}
                  style={{ animationDelay: `${Math.min(idx * 30, 240)}ms` }}
                  className={cn(
                    'animate-tg-fade-up flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors',
                    isHighlighted ? 'bg-tg-surface2' : 'hover:bg-tg-surface2/60',
                  )}
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <span
                      className={cn(
                        'w-14 shrink-0 font-display text-[28px] font-medium leading-none tabular-nums',
                        scoreColor,
                      )}
                    >
                      <CountUp value={inc.riskScore} />
                    </span>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[14px] font-semibold text-tg-text">
                          {inc.deviceName}
                        </span>
                        <span className="font-mono text-[10px] text-tg-textMuted">
                          {inc.id}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[12px] text-tg-textSecondary">
                        {inc.detectionType} · {inc.inUse ? 'in use' : 'idle'} · {inc.status}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <StatusBadge
                      tone={
                        inc.status === 'contained'
                          ? 'mint'
                          : inc.severity === 'critical'
                            ? 'coral'
                            : 'neutral'
                      }
                    >
                      {inc.recommendedLevel} · TIER {inc.safetyTier}
                    </StatusBadge>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
