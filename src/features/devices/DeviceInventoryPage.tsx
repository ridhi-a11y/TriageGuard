import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CountUp } from '@/components/common/CountUp';
import { DataTable, type TableColumn } from '@/components/common/DataTable';
import { LoadingState } from '@/components/common/LoadingState';
import { SearchFilter } from '@/components/common/SearchFilter';
import { StatusBadge } from '@/components/common/StatusBadge';
import { PageHeader } from '@/components/layout/PageHeader';
import { useDeviceStore } from '@/store/deviceStore';
import { useIncidentStore } from '@/store/incidentStore';
import type { Device } from '@/types/device';
import { APP_CONFIG } from '@/utils/constants';
import { cn, formatRelativeTime } from '@/utils/formatters';

interface WardCluster {
  key: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  devices: Device[];
}

function mapDepartmentToWard(dept: string): string {
  const lower = dept.toLowerCase();
  if (lower.includes('radiology')) return 'RADIOLOGY';
  if (lower.includes('icu') || lower.includes('emergency') || lower.includes('surgical') || lower.includes('oncology')) {
    return 'ICU & ACUTE CARE';
  }
  if (lower.includes('lab') || lower.includes('pathology')) return 'PATHOLOGY LAB';
  return 'ADMIN & FACILITIES';
}

export function DeviceInventoryPage() {
  const navigate = useNavigate();
  const devices = useDeviceStore((s) => s.devices);
  const loading = useDeviceStore((s) => s.loading);
  const incidents = useIncidentStore((s) => s.incidents);

  const [viewMode, setViewMode] = useState<'map' | 'table'>('map');
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('DEV-MRI-01');

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [tierFilter, setTierFilter] = useState('all');
  const [riskFilter, setRiskFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    if (devices.length > 0 && !devices.some((d) => d.id === selectedDeviceId)) {
      setSelectedDeviceId(devices[0].id);
    }
  }, [devices, selectedDeviceId]);

  const selectedDevice = useMemo(
    () => devices.find((d) => d.id === selectedDeviceId) ?? devices[0] ?? null,
    [devices, selectedDeviceId],
  );

  const selectedIncident = useMemo(
    () =>
      selectedDevice
        ? incidents.find((i) => i.deviceId === selectedDevice.id && i.status !== 'resolved')
        : undefined,
    [incidents, selectedDevice],
  );

  const wardClusters: WardCluster[] = useMemo(() => {
    const groups: Record<string, Device[]> = {
      RADIOLOGY: [],
      'ICU & ACUTE CARE': [],
      'PATHOLOGY LAB': [],
      'ADMIN & FACILITIES': [],
    };
    for (const d of devices) {
      groups[mapDepartmentToWard(d.department)].push(d);
    }

    // Sort highest risk first inside each ward so critical devices are prominent
    Object.values(groups).forEach((arr) => arr.sort((a, b) => b.riskScore - a.riskScore));

    return [
      { key: 'RADIOLOGY', label: 'RADIOLOGY', x: 16, y: 16, w: 332, h: 255, devices: groups.RADIOLOGY },
      { key: 'ICU & ACUTE CARE', label: 'ICU & ACUTE CARE', x: 368, y: 16, w: 332, h: 255, devices: groups['ICU & ACUTE CARE'] },
      { key: 'PATHOLOGY LAB', label: 'PATHOLOGY LAB', x: 16, y: 290, w: 332, h: 175, devices: groups['PATHOLOGY LAB'] },
      { key: 'ADMIN & FACILITIES', label: 'ADMIN & FACILITIES', x: 368, y: 290, w: 332, h: 175, devices: groups['ADMIN & FACILITIES'] },
    ];
  }, [devices]);

  const deviceTypes = useMemo(
    () => Array.from(new Set(devices.map((d) => d.type))).sort(),
    [devices],
  );

  const filteredDevices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return devices.filter((d) => {
      if (
        q &&
        !d.name.toLowerCase().includes(q) &&
        !d.id.toLowerCase().includes(q) &&
        !d.ipAddress.toLowerCase().includes(q) &&
        !d.department.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (typeFilter !== 'all' && d.type !== typeFilter) return false;
      if (tierFilter !== 'all' && String(d.safetyTier) !== tierFilter) return false;
      if (statusFilter !== 'all' && d.status !== statusFilter) return false;
      if (riskFilter === 'critical' && d.riskScore < 100) return false;
      if (riskFilter === 'elevated' && (d.riskScore < 45 || d.riskScore >= 100)) return false;
      if (riskFilter === 'low' && d.riskScore >= 45) return false;
      return true;
    });
  }, [devices, riskFilter, search, statusFilter, tierFilter, typeFilter]);

  const getDotColor = (d: Device) => {
    if (d.status === 'offline') return '#8F9A94';
    if (d.riskScore >= APP_CONFIG.incidentThreshold || d.status === 'isolated') return '#FF5A3C';
    if (d.riskScore >= 45 || d.status === 'under_review') return '#F2B84B';
    return '#7CF2C0';
  };

  const columns: TableColumn<Device>[] = [
    {
      key: 'id',
      header: 'Device ID',
      render: (d) => <span className="font-mono text-[12px] text-tg-textSecondary">{d.id}</span>,
    },
    {
      key: 'name',
      header: 'Device Name',
      render: (d) => (
        <div>
          <div className="font-medium text-tg-text">{d.name}</div>
          <div className="text-[11px] text-tg-textMuted">{d.department}</div>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      render: (d) => <span className="text-tg-textSecondary">{d.type}</span>,
    },
    {
      key: 'ip',
      header: 'IP Address',
      render: (d) => <span className="font-mono text-[12px] text-tg-mint">{d.ipAddress}</span>,
    },
    {
      key: 'tier',
      header: 'Safety Tier',
      render: (d) => (
        <StatusBadge tone={d.safetyTier === 3 ? 'coral' : d.safetyTier === 2 ? 'amber' : 'neutral'}>
          Tier {d.safetyTier}
        </StatusBadge>
      ),
    },
    {
      key: 'riskScore',
      header: 'Risk',
      render: (d) => (
        <span
          className={cn(
            'font-display text-[18px] font-medium tabular-nums',
            d.riskScore >= 100
              ? 'text-tg-coral'
              : d.riskScore >= 45
                ? 'text-tg-amber'
                : 'text-tg-mint',
          )}
        >
          {d.riskScore}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (d) => (
        <StatusBadge
          tone={
            d.status === 'online'
              ? 'mint'
              : d.status === 'isolated'
                ? 'coral'
                : d.status === 'offline'
                  ? 'neutral'
                  : 'amber'
          }
          dot
        >
          {d.status.replace('_', ' ')}
        </StatusBadge>
      ),
    },
    {
      key: 'inUse',
      header: 'In Use',
      render: (d) =>
        d.inUse ? (
          <StatusBadge tone="mint">Active care</StatusBadge>
        ) : (
          <StatusBadge tone="neutral">Idle</StatusBadge>
        ),
    },
    {
      key: 'lastSeen',
      header: 'Last Seen',
      align: 'right',
      render: (d) => (
        <span className="font-mono text-[11px] text-tg-textMuted">
          {formatRelativeTime(d.lastSeen)}
        </span>
      ),
    },
  ];

  if (loading && devices.length === 0) {
    return <LoadingState label="Mapping clinical wards..." />;
  }

  return (
    <div>
      <PageHeader
        eyebrow="WARD MAP · DEVICES PLACED WHERE PATIENTS ARE"
        title={
          <>
            Clinical fleet across{' '}
            <span className="italic text-tg-mint">{devices.length} endpoints.</span>
          </>
        }
        subtitle="Select any medical device on the floor plan or switch to table view to filter the full asset inventory."
        actions={
          <div className="inline-flex gap-1 rounded-full border border-tg-border bg-tg-surface p-1">
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={cn(
                'h-8 rounded-full border px-4 text-[12px] font-medium transition-colors',
                viewMode === 'map'
                  ? 'border-tg-mint/60 bg-tg-mint/10 text-tg-mint'
                  : 'border-transparent text-tg-textSecondary hover:border-tg-mint/35 hover:text-tg-text',
              )}
            >
              Ward Map
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={cn(
                'h-8 rounded-full border px-4 text-[12px] font-medium transition-colors',
                viewMode === 'table'
                  ? 'border-tg-mint/60 bg-tg-mint/10 text-tg-mint'
                  : 'border-transparent text-tg-textSecondary hover:border-tg-mint/35 hover:text-tg-text',
              )}
            >
              Table View
            </button>
          </div>
        }
      />

      {viewMode === 'map' ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
          {/* LEFT: Floor-plan SVG */}
          <section className="lg:col-span-8 rounded-card border border-tg-border bg-tg-surface p-4 sm:p-5">
            <svg
              viewBox="0 0 716 482"
              className="h-auto w-full"
              role="img"
              aria-label="Hospital Ward Device Floor Plan"
            >
              {wardClusters.map((ward) => {
                const maxShown = ward.h > 200 ? 12 : 8;
                const shown = ward.devices.slice(0, maxShown);
                const cols = 3;
                return (
                  <g key={ward.key}>
                    <rect
                      x={ward.x}
                      y={ward.y}
                      width={ward.w}
                      height={ward.h}
                      rx={16}
                      fill="#121816"
                      stroke="#1E2623"
                      strokeWidth={1.2}
                    />
                    <text
                      x={ward.x + 18}
                      y={ward.y + 26}
                      fill="#8F9A94"
                      fontSize="10.5"
                      fontFamily="JetBrains Mono, monospace"
                      letterSpacing="0.08em"
                    >
                      {ward.label} · {ward.devices.length}
                    </text>

                    {shown.map((dev, idx) => {
                      const col = idx % cols;
                      const row = Math.floor(idx / cols);
                      const px = ward.x + 26 + col * 102;
                      const py = ward.y + 62 + row * 48;
                      const color = getDotColor(dev);
                      const isSelected = selectedDevice?.id === dev.id;
                      const isCritical = dev.riskScore >= APP_CONFIG.incidentThreshold;

                      return (
                        <g
                          key={dev.id}
                          tabIndex={0}
                          role="button"
                          aria-label={`${dev.name} risk ${dev.riskScore}`}
                          className="cursor-pointer focus:outline-none"
                          onClick={() => setSelectedDeviceId(dev.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedDeviceId(dev.id);
                            }
                          }}
                        >
                          {isCritical && (
                            <circle
                              cx={px}
                              cy={py}
                              r={10}
                              fill="none"
                              stroke={color}
                              strokeWidth={1.3}
                              style={{ transformOrigin: `${px}px ${py}px` }}
                              className="animate-tg-pulse-ring"
                            />
                          )}
                          {isSelected && (
                            <circle
                              cx={px}
                              cy={py}
                              r={11}
                              fill="none"
                              stroke="#7CF2C0"
                              strokeWidth={1.6}
                            />
                          )}
                          <circle cx={px} cy={py} r={6.5} fill={color} />
                          <text
                            x={px + 16}
                            y={py + 4}
                            fill={isSelected ? '#E9E4D8' : '#A9B2AD'}
                            fontSize="10.5"
                            fontFamily="Inter, sans-serif"
                            fontWeight={isSelected ? '600' : '500'}
                          >
                            {dev.name}
                          </text>
                        </g>
                      );
                    })}
                  </g>
                );
              })}

              {/* Dashed coral arc from compromised MRI-01 arching clear above ward boxes */}
              <path
                d="M 42 78 Q 220 4 460 14"
                fill="none"
                stroke="#FF5A3C"
                strokeWidth={1.4}
                strokeDasharray="4 4"
                opacity={0.75}
              />
            </svg>
          </section>

          {/* RIGHT: Selected Device Card */}
          <aside className="lg:col-span-4 rounded-card border border-tg-border bg-tg-surface p-6 space-y-5">
            {selectedDevice && (
              <>
                <div>
                  <div className="font-mono-label text-tg-textMuted">
                    {selectedDevice.name.toUpperCase()} · {selectedDevice.department.toUpperCase()}
                  </div>
                  <h2 className="mt-2 font-display text-[28px] font-medium leading-tight text-tg-text">
                    {selectedDevice.name}
                  </h2>
                  <p className="mt-1 font-mono text-[11px] text-tg-textSecondary">
                    {selectedDevice.ipAddress} · {selectedDevice.networkState.vlan} ·{' '}
                    {selectedDevice.firmware}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-inner border border-tg-border bg-tg-surface2 p-3.5">
                    <div className="font-mono-label text-tg-textMuted">RISK</div>
                    <div
                      className={cn(
                        'mt-1.5 font-display text-[26px] font-medium leading-none',
                        selectedDevice.riskScore >= 100
                          ? 'text-tg-coral'
                          : selectedDevice.riskScore >= 45
                            ? 'text-tg-amber'
                            : 'text-tg-mint',
                      )}
                    >
                      <CountUp value={selectedDevice.riskScore} />
                    </div>
                  </div>

                  <div className="rounded-inner border border-tg-border bg-tg-surface2 p-3.5">
                    <div className="font-mono-label text-tg-textMuted">REQUESTS/MIN</div>
                    <div className="mt-1.5 font-display text-[26px] font-medium leading-none text-tg-amber">
                      <CountUp value={selectedDevice.currentReqPerMin} />
                    </div>
                  </div>

                  <div className="rounded-inner border border-tg-border bg-tg-surface2 p-3.5">
                    <div className="font-mono-label text-tg-textMuted">BASELINE</div>
                    <div className="mt-1.5 font-display text-[26px] font-medium leading-none text-tg-text">
                      {selectedDevice.baselineReqPerMin}
                    </div>
                  </div>

                  <div className="rounded-inner border border-tg-border bg-tg-surface2 p-3.5">
                    <div className="font-mono-label text-tg-textMuted">CONTAINMENT</div>
                    <div className="mt-1.5 font-display text-[26px] font-medium leading-none text-tg-mint">
                      {selectedDevice.networkState.activeContainment ?? 'None'}
                    </div>
                  </div>
                </div>

                {(selectedDevice.inUse || selectedDevice.safetyTier === 3) && (
                  <div className="rounded-inner border border-tg-amber/30 bg-tg-amber/10 p-3.5 text-[12px] leading-[18px] text-tg-amber">
                    {selectedDevice.usageContext}.{' '}
                    {selectedDevice.safetyTier === 3 && selectedDevice.inUse
                      ? 'Full isolation disabled while patient care is active.'
                      : `Tier ${selectedDevice.safetyTier} clinical asset protection active.`}
                  </div>
                )}

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() =>
                      navigate(
                        selectedIncident
                          ? `/incidents/${selectedIncident.id}`
                          : `/devices/${selectedDevice.id}`,
                      )
                    }
                    className="flex h-11 w-full items-center justify-center rounded-full border border-tg-mint/55 bg-tg-mint/12 px-5 text-[13px] font-semibold text-tg-mint hover:bg-tg-mint/20"
                  >
                    {selectedIncident ? 'Open investigation' : 'Open device details'}
                  </button>

                  {selectedIncident && (
                    <Link
                      to={`/devices/${selectedDevice.id}`}
                      className="flex h-10 w-full items-center justify-center rounded-full border border-tg-borderStrong bg-tg-surface2 px-4 text-[12px] font-medium text-tg-textSecondary hover:text-tg-text"
                    >
                      Inspect telemetry & network state
                    </Link>
                  )}
                </div>
              </>
            )}
          </aside>
        </div>
      ) : (
        <div className="space-y-4">
          <SearchFilter
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search ID, name, IP, or department..."
            filters={[
              {
                key: 'type',
                label: 'Device Type',
                value: typeFilter,
                onChange: setTypeFilter,
                options: [
                  { label: 'All Types', value: 'all' },
                  ...deviceTypes.map((t) => ({ label: t, value: t })),
                ],
              },
              {
                key: 'tier',
                label: 'Safety Tier',
                value: tierFilter,
                onChange: setTierFilter,
                options: [
                  { label: 'All Tiers', value: 'all' },
                  { label: 'Tier 3 – Patient-Critical', value: '3' },
                  { label: 'Tier 2 – Moderate', value: '2' },
                  { label: 'Tier 1 – Low', value: '1' },
                ],
              },
              {
                key: 'risk',
                label: 'Risk Level',
                value: riskFilter,
                onChange: setRiskFilter,
                options: [
                  { label: 'All Risk Levels', value: 'all' },
                  { label: 'Critical (≥ 100)', value: 'critical' },
                  { label: 'Elevated (45–99)', value: 'elevated' },
                  { label: 'Low (< 45)', value: 'low' },
                ],
              },
              {
                key: 'status',
                label: 'Status',
                value: statusFilter,
                onChange: setStatusFilter,
                options: [
                  { label: 'All Statuses', value: 'all' },
                  { label: 'Online', value: 'online' },
                  { label: 'Under Review', value: 'under_review' },
                  { label: 'Contained', value: 'contained' },
                  { label: 'Isolated', value: 'isolated' },
                  { label: 'Offline', value: 'offline' },
                ],
              },
            ]}
            rightSlot={
              <span className="font-mono text-[11px] text-tg-textMuted">
                {filteredDevices.length} OF {devices.length}
              </span>
            }
          />

          <DataTable
            columns={columns}
            data={filteredDevices}
            rowKey={(d) => d.id}
            onRowClick={(d) => navigate(`/devices/${d.id}`)}
          />
        </div>
      )}
    </div>
  );
}
