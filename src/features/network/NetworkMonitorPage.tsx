import { Activity, ArrowUpRight, Cpu, Layers, Shield } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { TrafficChart } from '@/components/charts/TrafficChart';
import { CountUp } from '@/components/common/CountUp';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingState } from '@/components/common/LoadingState';
import { StatusBadge } from '@/components/common/StatusBadge';
import { PageHeader } from '@/components/layout/PageHeader';
import { useDashboardStore } from '@/store/dashboardStore';
import { useDeviceStore } from '@/store/deviceStore';
import { useSystemStore } from '@/store/systemStore';
import { cn } from '@/utils/formatters';

export function NetworkMonitorPage() {
  const devices = useDeviceStore((s) => s.devices);
  const events = useDashboardStore((s) => s.events);
  const trafficSeries = useDashboardStore((s) => s.trafficSeries);
  const suspiciousDestinations = useDashboardStore((s) => s.suspiciousDestinations);
  const markDestinationBlocked = useDashboardStore((s) => s.markDestinationBlocked);
  const addActivity = useDashboardStore((s) => s.addActivity);
  const addToast = useSystemStore((s) => s.addToast);

  const vlanCounts = useMemo(() => {
    const imaging = devices.filter((d) => d.networkState.vlan.includes('20')).length;
    const icu = devices.filter((d) => d.networkState.vlan.includes('10')).length;
    const general = devices.filter((d) => d.networkState.vlan.includes('30')).length;
    const quarantine = devices.filter((d) => d.networkState.vlan.includes('99')).length;
    return { imaging, icu, general, quarantine };
  }, [devices]);

  const networkMetrics = useMemo(() => {
    const blockedCount = suspiciousDestinations.filter((d) => d.blocked).length;
    const activeFlows = suspiciousDestinations.filter((d) => !d.blocked).length;
    const latestPoint = trafficSeries[trafficSeries.length - 1];
    const totalBandwidthMbps =
      (latestPoint?.inboundMbps ?? 52) + (latestPoint?.outboundMbps ?? 48);

    // Top talkers by bytes/min
    const topTalkers = [...devices]
      .filter((d) => d.status !== 'offline')
      .map((d) => ({
        device: d,
        totalBytesPerMin: d.bytesInPerMin + d.bytesOutPerMin,
      }))
      .sort((a, b) => b.totalBytesPerMin - a.totalBytesPerMin)
      .slice(0, 5);
    const maxBytes = Math.max(1, topTalkers[0]?.totalBytesPerMin ?? 1);

    // Protocol breakdown from telemetry events
    const protoCounts = new Map<string, number>();
    for (const evt of events) {
      protoCounts.set(evt.protocol, (protoCounts.get(evt.protocol) ?? 0) + 1);
    }
    const protocols = Array.from(protoCounts.entries())
      .map(([protocol, count]) => ({
        protocol,
        count,
        pct: Math.round((count / Math.max(1, events.length)) * 100),
      }))
      .sort((a, b) => b.count - a.count);

    return {
      blockedCount,
      activeFlows,
      totalBandwidthMbps,
      latestInbound: latestPoint?.inboundMbps ?? 52,
      latestOutbound: latestPoint?.outboundMbps ?? 48,
      topTalkers,
      maxBytes,
      protocols,
    };
  }, [devices, events, suspiciousDestinations, trafficSeries]);

  const primaryThreat = suspiciousDestinations[0];
  const anyUnblockedThreat = suspiciousDestinations.some((d) => !d.blocked && d.risk === 'critical');

  const toggleBlock = (ip: string, currentlyBlocked: boolean) => {
    markDestinationBlocked(ip, !currentlyBlocked);
    addActivity({
      id: `FEED-${Date.now()}`,
      timestamp: new Date().toISOString(),
      description: !currentlyBlocked
        ? `Blocked destination ${ip} (Simulated)`
        : `Unblocked destination ${ip} (Simulated)`,
      deviceName: 'Core Switch',
      badgeText: !currentlyBlocked ? 'Simulated' : 'Reversed',
      badgeTone: !currentlyBlocked ? 'amber' : 'blue',
    });
    addToast({
      title: !currentlyBlocked ? 'Destination Blocked (Simulated)' : 'Destination Unblocked (Simulated)',
      message: `${ip} ${!currentlyBlocked ? 'added to' : 'removed from'} L2 egress drop ACL.`,
      variant: !currentlyBlocked ? 'success' : 'info',
      simulated: true,
    });
  };

  if (devices.length === 0) {
    return <LoadingState label="Inspecting passive VLAN telemetry..." />;
  }

  return (
    <div className="flex flex-1 flex-col gap-5">
      <PageHeader
        className="mb-0"
        eyebrow="PASSIVE VLAN TELEMETRY & EGRESS CONTROL"
        title="Who is talking to whom, and who shouldn't be."
        subtitle="Inspect hospital VLAN flows, manage L2 egress destination ACLs, and track top bandwidth talkers."
      />

      {/* Row 1: 4 Equal KPI Summary Cards */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-4">
          <div className="font-mono-label text-tg-textMuted">MONITORED VLANS</div>
          <div className="mt-2 font-display text-[30px] font-medium leading-none text-tg-mint">
            4
          </div>
          <div className="mt-2 text-[11px] text-tg-textSecondary">
            Imaging, Clinical, General, Quarantine
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-4">
          <div className="font-mono-label text-tg-textMuted">TOTAL THROUGHPUT</div>
          <div className="mt-2 flex items-baseline gap-1 font-display text-[30px] font-medium leading-none text-tg-text">
            <CountUp value={networkMetrics.totalBandwidthMbps} />
            <span className="font-mono text-[12px] text-tg-textMuted">Mbps</span>
          </div>
          <div className="mt-2 text-[11px] text-tg-textSecondary">
            {networkMetrics.latestInbound} in · {networkMetrics.latestOutbound} out
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-4">
          <div className="font-mono-label text-tg-textMuted">BLOCKED EXTERNAL IPS</div>
          <div className="mt-2 font-display text-[30px] font-medium leading-none text-tg-mint">
            <CountUp value={networkMetrics.blockedCount} />
          </div>
          <div className="mt-2 text-[11px] text-tg-textSecondary">L2 egress ACL drops active</div>
        </div>

        <div className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-4">
          <div className="font-mono-label text-tg-textMuted">ACTIVE SUSPICIOUS FLOWS</div>
          <div className="mt-2 font-display text-[30px] font-medium leading-none text-tg-coral">
            <CountUp value={networkMetrics.activeFlows} />
          </div>
          <div className="mt-2 text-[11px] text-tg-textSecondary">
            External endpoints still watching
          </div>
        </div>
      </section>

      {/* Row 2: Topology SVG (7 cols) + Suspicious Destinations (5 cols) with matched heights */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-stretch">
        {/* LEFT (7 cols): Topology SVG */}
        <div className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-5 lg:col-span-7">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-mono-label text-tg-textMuted">HOSPITAL VLAN TOPOLOGY</span>
            <StatusBadge tone={anyUnblockedThreat ? 'coral' : 'mint'} dot>
              {anyUnblockedThreat ? 'Egress Threat Active' : 'Egress Contained'}
            </StatusBadge>
          </div>

          <div className="flex-1 min-h-[260px]">
            <svg
              viewBox="0 0 660 360"
              className="h-full w-full"
              role="img"
              aria-label="Hospital VLAN Network Topology"
            >
              {/* Flows from VLANs to Core Switch */}
              <line x1="150" y1="92" x2="315" y2="185" stroke="#2F3A36" strokeWidth={1.6} />
              <line x1="150" y1="270" x2="315" y2="195" stroke="#2F3A36" strokeWidth={1.6} />
              <line x1="330" y1="220" x2="330" y2="275" stroke="#2F3A36" strokeWidth={1.6} />

              {/* Malicious / Blocked Egress Flow */}
              <line
                x1="408"
                y1="190"
                x2="515"
                y2="190"
                stroke="#FF5A3C"
                strokeWidth={2}
                strokeDasharray="5 4"
                className="animate-tg-dash"
              />

              {/* Imaging VLAN Cluster */}
              <g>
                <circle cx="115" cy="86" r="50" fill="#1A211E" stroke="#2F3A36" strokeWidth={1.2} />
                <circle
                  cx="115"
                  cy="86"
                  r={14}
                  fill="none"
                  stroke="#FF5A3C"
                  strokeWidth={1.4}
                  style={{ transformOrigin: '115px 86px' }}
                  className="animate-tg-pulse-ring"
                />
                <text x="115" y="84" textAnchor="middle" fill="#E9E4D8" fontSize="12.5" fontWeight="500">
                  Imaging
                </text>
                <text
                  x="115"
                  y="101"
                  textAnchor="middle"
                  fill="#8F9A94"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {vlanCounts.imaging} nodes
                </text>
              </g>

              {/* ICU VLAN Cluster */}
              <g>
                <circle cx="115" cy="276" r="50" fill="#1A211E" stroke="#2F3A36" strokeWidth={1.2} />
                <text x="115" y="274" textAnchor="middle" fill="#E9E4D8" fontSize="12.5" fontWeight="500">
                  ICU
                </text>
                <text
                  x="115"
                  y="291"
                  textAnchor="middle"
                  fill="#8F9A94"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {vlanCounts.icu} nodes
                </text>
              </g>

              {/* Core Switch Node */}
              <g>
                <rect
                  x="252"
                  y="150"
                  width="156"
                  height="78"
                  rx="36"
                  fill="#1A211E"
                  stroke="#2F3A36"
                  strokeWidth={1.4}
                />
                <text x="330" y="185" textAnchor="middle" fill="#E9E4D8" fontSize="13" fontWeight="600">
                  Core switch
                </text>
                <text
                  x="330"
                  y="203"
                  textAnchor="middle"
                  fill="#7CF2C0"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                >
                  PASSIVE TAP
                </text>
              </g>

              {/* General / Quarantine Cluster */}
              <g>
                <circle cx="330" cy="312" r="40" fill="#1A211E" stroke="#2F3A36" strokeWidth={1.2} />
                <text x="330" y="309" textAnchor="middle" fill="#E9E4D8" fontSize="12" fontWeight="500">
                  General
                </text>
                <text
                  x="330"
                  y="325"
                  textAnchor="middle"
                  fill="#8F9A94"
                  fontSize="9.5"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {vlanCounts.general} · Q:{vlanCounts.quarantine}
                </text>
              </g>

              {/* External Flagged Destination */}
              <g>
                <circle
                  cx="565"
                  cy="190"
                  r="50"
                  fill="#FF5A3C"
                  fillOpacity={0.08}
                  stroke="#FF5A3C"
                  strokeWidth={1.5}
                />
                <text x="565" y="185" textAnchor="middle" fill="#E9E4D8" fontSize="12" fontWeight="500">
                  {primaryThreat?.category === 'Command & Control' ? 'Tor exit' : 'External C2'}
                </text>
                <text
                  x="565"
                  y="203"
                  textAnchor="middle"
                  fill="#FF5A3C"
                  fontSize="11"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {anyUnblockedThreat ? 'active' : 'blocked'}
                </text>
              </g>
            </svg>
          </div>

          <div className="mt-3 grid grid-cols-4 gap-2 border-t border-tg-border pt-3 font-mono text-[10px]">
            <div className="rounded-inner border border-tg-border bg-tg-surface2/60 px-2.5 py-1.5 text-tg-textSecondary">
              VLAN-20: <span className="text-tg-text">{vlanCounts.imaging}</span>
            </div>
            <div className="rounded-inner border border-tg-border bg-tg-surface2/60 px-2.5 py-1.5 text-tg-textSecondary">
              VLAN-10: <span className="text-tg-text">{vlanCounts.icu}</span>
            </div>
            <div className="rounded-inner border border-tg-border bg-tg-surface2/60 px-2.5 py-1.5 text-tg-textSecondary">
              VLAN-30: <span className="text-tg-text">{vlanCounts.general}</span>
            </div>
            <div className="rounded-inner border border-tg-border bg-tg-surface2/60 px-2.5 py-1.5 text-tg-amber">
              VLAN-99: <span>{vlanCounts.quarantine}</span>
            </div>
          </div>
        </div>

        {/* RIGHT (5 cols): Suspicious Destinations */}
        <div className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-5 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <span className="font-mono-label text-tg-textMuted">SUSPICIOUS DESTINATIONS</span>
            <Link
              to="/app/playbooks"
              className="inline-flex items-center gap-1 font-mono text-[11px] text-tg-mint hover:underline"
            >
              Playbooks
              <ArrowUpRight className="h-3 w-3" />
            </Link>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-tg-border rounded-inner border border-tg-border bg-tg-bg/40">
            {suspiciousDestinations.length === 0 ? (
              <div className="flex h-full items-center justify-center p-6">
                <EmptyState
                  title="No suspicious egress endpoints"
                  description="All observed external network destinations match clinical allowlists."
                />
              </div>
            ) : (
              suspiciousDestinations.map((dest) => {
                const chipTone = dest.blocked
                  ? 'mint'
                  : dest.risk === 'critical' || dest.risk === 'high'
                    ? 'amber'
                    : 'neutral';
                const chipLabel = dest.blocked
                  ? 'BLOCKED'
                  : dest.risk === 'critical' || dest.risk === 'high'
                    ? 'WATCHING'
                    : 'ALLOWED';

                return (
                  <div
                    key={dest.ip}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[13px] font-semibold text-tg-text">
                          {dest.ip}
                        </span>
                        <span className="font-mono text-[10px] text-tg-textMuted">
                          {dest.asn.split(' ')[0]}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-tg-textSecondary">
                        {dest.category} · {dest.hitCount} hits · {dest.affectedDevices.join(', ')}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <StatusBadge tone={chipTone}>{chipLabel}</StatusBadge>
                      <button
                        type="button"
                        onClick={() => toggleBlock(dest.ip, dest.blocked)}
                        className={cn(
                          'h-7 rounded-full border px-3 font-mono text-[10px] font-medium uppercase tracking-[0.06em] transition-colors',
                          dest.blocked
                            ? 'border-tg-borderStrong bg-tg-surface2 text-tg-textSecondary hover:text-tg-text'
                            : 'border-tg-coral/50 bg-tg-coral/15 text-tg-coral hover:bg-tg-coral/25',
                        )}
                      >
                        {dest.blocked ? 'Unblock' : 'Block'}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-tg-border pt-3 font-mono text-[10px] text-tg-textMuted">
            <span className="inline-flex items-center gap-1.5">
              <Shield className="h-3.5 w-3.5 text-tg-mint" />
              L2 DESTINATION ACL ENFORCEMENT
            </span>
            <span>{networkMetrics.blockedCount} DROPS ACTIVE</span>
          </div>
        </div>
      </section>

      {/* Row 3: 3 Equal Bottom Modules (fills bottom of page cleanly) */}
      <section className="grid flex-1 grid-cols-1 gap-5 lg:grid-cols-3 lg:items-stretch">
        {/* Top Talkers */}
        <div className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-5">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-mono-label text-tg-textMuted">
                <Cpu className="h-3.5 w-3.5 text-tg-mint" />
                TOP TALKERS (BYTES/MIN)
              </span>
              <span className="font-mono text-[10px] text-tg-mint">LIVE FLOWS</span>
            </div>

            <div className="space-y-2.5">
              {networkMetrics.topTalkers.map(({ device, totalBytesPerMin }) => {
                const pct = Math.max(8, Math.round((totalBytesPerMin / networkMetrics.maxBytes) * 100));
                const mbPerMin = (totalBytesPerMin / 1_000_000).toFixed(2);
                return (
                  <Link
                    key={device.id}
                    to={`/app/devices/${device.id}`}
                    className="block rounded-inner border border-tg-border bg-tg-surface2/50 p-2.5 transition-colors hover:border-tg-borderStrong"
                  >
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-medium text-tg-text">
                        {device.name}{' '}
                        <span className="font-mono text-[10px] text-tg-textMuted">
                          ({device.networkState.vlan})
                        </span>
                      </span>
                      <span className="font-mono text-[11px] text-tg-mint">{mbPerMin} MB/m</span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-tg-bg">
                      <div className="h-full rounded-full bg-tg-mint" style={{ width: `${pct}%` }} />
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="mt-3 font-mono text-[10px] text-tg-textMuted">
            Includes DICOM imaging & telemetry streams
          </div>
        </div>

        {/* Protocol Breakdown */}
        <div className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-5">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-mono-label text-tg-textMuted">
                <Layers className="h-3.5 w-3.5 text-tg-amber" />
                PROTOCOL BREAKDOWN
              </span>
              <span className="font-mono text-[10px] text-tg-textSecondary">
                {events.length} SESSIONS
              </span>
            </div>

            <div className="space-y-2.5">
              {networkMetrics.protocols.map((p) => {
                const isRiskyProto = p.protocol === 'SSH' || p.protocol === 'TCP';
                return (
                  <div
                    key={p.protocol}
                    className="rounded-inner border border-tg-border bg-tg-surface2/50 p-2.5"
                  >
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-mono font-semibold text-tg-text">{p.protocol}</span>
                      <span className="font-mono text-[11px] text-tg-textSecondary">
                        {p.count} events ({p.pct}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-tg-bg">
                      <div
                        className={cn(
                          'h-full rounded-full',
                          isRiskyProto ? 'bg-tg-coral' : 'bg-tg-amber',
                        )}
                        style={{ width: `${Math.max(10, p.pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-3 font-mono text-[10px] text-tg-textMuted">
            Clinical HL7/DICOM vs management TCP/SSH
          </div>
        </div>

        {/* Bandwidth & Tap Latency */}
        <div className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-5">
          <div className="mb-2 flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-mono-label text-tg-textMuted">
              <Activity className="h-3.5 w-3.5 text-tg-mint" />
              BANDWIDTH & TAP HEALTH
            </span>
            <span className="font-mono text-[10px] text-tg-mint">1.8ms · 0.0% LOSS</span>
          </div>

          <div className="flex-1 min-h-[200px]">
            <TrafficChart data={trafficSeries} mode="bandwidth" height="100%" />
          </div>

          <div className="mt-2 grid grid-cols-2 gap-2 border-t border-tg-border pt-2.5 font-mono text-[10px]">
            <div className="rounded-inner border border-tg-border bg-tg-surface2/60 px-3 py-1.5 text-tg-mint">
              INGRESS: {networkMetrics.latestInbound} Mbps
            </div>
            <div className="rounded-inner border border-tg-border bg-tg-surface2/60 px-3 py-1.5 text-tg-amber">
              EGRESS: {networkMetrics.latestOutbound} Mbps
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
