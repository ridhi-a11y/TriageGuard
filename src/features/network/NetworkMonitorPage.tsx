import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '@/components/common/StatusBadge';
import { PageHeader } from '@/components/layout/PageHeader';
import { useDashboardStore } from '@/store/dashboardStore';
import { useDeviceStore } from '@/store/deviceStore';
import { useSystemStore } from '@/store/systemStore';
import { cn } from '@/utils/formatters';

export function NetworkMonitorPage() {
  const devices = useDeviceStore((s) => s.devices);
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

  return (
    <div className="space-y-6">
      <PageHeader
        className="mb-0"
        eyebrow="PASSIVE VLAN TELEMETRY"
        title="Who is talking to whom, and who shouldn't be."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* LEFT (7 cols): Topology SVG */}
        <section className="lg:col-span-7 rounded-card border border-tg-border bg-tg-surface p-5">
          <svg
            viewBox="0 0 660 400"
            className="h-auto w-full"
            role="img"
            aria-label="Hospital VLAN Network Topology"
          >
            {/* Flows from VLANs to Core Switch */}
            <line x1="150" y1="100" x2="315" y2="210" stroke="#2F3A36" strokeWidth={1.6} />
            <line x1="150" y1="305" x2="315" y2="225" stroke="#2F3A36" strokeWidth={1.6} />
            <line x1="330" y1="248" x2="330" y2="305" stroke="#2F3A36" strokeWidth={1.6} />

            {/* Malicious / Blocked Egress Flow */}
            <line
              x1="408"
              y1="215"
              x2="515"
              y2="215"
              stroke="#FF5A3C"
              strokeWidth={1.8}
              strokeDasharray="5 4"
            />

            {/* Imaging VLAN Cluster */}
            <g>
              <circle cx="115" cy="95" r="54" fill="#1A211E" stroke="#2F3A36" strokeWidth={1.2} />
              <circle
                cx="115"
                cy="95"
                r={14}
                fill="none"
                stroke="#FF5A3C"
                strokeWidth={1.4}
                style={{ transformOrigin: '115px 95px' }}
                className="animate-tg-pulse-ring"
              />
              <text
                x="115"
                y="93"
                textAnchor="middle"
                fill="#E9E4D8"
                fontSize="12.5"
                fontWeight="500"
              >
                Imaging
              </text>
              <text
                x="115"
                y="110"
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
              <circle cx="115" cy="310" r="54" fill="#1A211E" stroke="#2F3A36" strokeWidth={1.2} />
              <text
                x="115"
                y="308"
                textAnchor="middle"
                fill="#E9E4D8"
                fontSize="12.5"
                fontWeight="500"
              >
                ICU
              </text>
              <text
                x="115"
                y="325"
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
                y="175"
                width="156"
                height="80"
                rx="38"
                fill="#1A211E"
                stroke="#2F3A36"
                strokeWidth={1.4}
              />
              <text
                x="330"
                y="212"
                textAnchor="middle"
                fill="#E9E4D8"
                fontSize="13"
                fontWeight="600"
              >
                Core switch
              </text>
              <text
                x="330"
                y="230"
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
              <circle cx="330" cy="346" r="44" fill="#1A211E" stroke="#2F3A36" strokeWidth={1.2} />
              <text
                x="330"
                y="343"
                textAnchor="middle"
                fill="#E9E4D8"
                fontSize="12"
                fontWeight="500"
              >
                General
              </text>
              <text
                x="330"
                y="359"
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
                cy="215"
                r="52"
                fill="#FF5A3C"
                fillOpacity={0.08}
                stroke="#FF5A3C"
                strokeWidth={1.5}
              />
              <text
                x="565"
                y="210"
                textAnchor="middle"
                fill="#E9E4D8"
                fontSize="12"
                fontWeight="500"
              >
                {primaryThreat?.category === 'Command & Control' ? 'Tor exit' : 'External C2'}
              </text>
              <text
                x="565"
                y="228"
                textAnchor="middle"
                fill="#FF5A3C"
                fontSize="11"
                fontFamily="JetBrains Mono, monospace"
              >
                {anyUnblockedThreat ? 'active' : 'blocked'}
              </text>
            </g>
          </svg>
        </section>

        {/* RIGHT (5 cols): Suspicious Destinations */}
        <section className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-mono-label text-tg-textMuted">SUSPICIOUS DESTINATIONS</span>
            <Link
              to="/playbooks"
              className="font-mono text-[11px] text-tg-mint hover:underline"
            >
              Playbooks →
            </Link>
          </div>

          <div className="divide-y divide-tg-border overflow-hidden rounded-card border border-tg-border bg-tg-surface">
            {suspiciousDestinations.map((dest) => {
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
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                >
                  <div className="min-w-0">
                    <div className="font-mono text-[14px] font-medium text-tg-text">
                      {dest.ip}
                    </div>
                    <div className="mt-0.5 text-[12px] text-tg-textSecondary">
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
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
