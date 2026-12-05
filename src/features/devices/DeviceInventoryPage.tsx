import {
  ArrowRight,
  Link2,
  Maximize2,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CountUp } from '@/components/common/CountUp';
import { DataTable, type TableColumn } from '@/components/common/DataTable';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingState } from '@/components/common/LoadingState';
import { SearchFilter } from '@/components/common/SearchFilter';
import { StatusBadge } from '@/components/common/StatusBadge';
import { PageHeader } from '@/components/layout/PageHeader';
import { useDashboardStore } from '@/store/dashboardStore';
import { useDeviceStore } from '@/store/deviceStore';
import { useIncidentStore } from '@/store/incidentStore';
import type { Device } from '@/types/device';
import type { SeverityLevel } from '@/types/incident';
import { APP_CONFIG } from '@/utils/constants';
import { cn, formatRelativeTime } from '@/utils/formatters';

interface WardCluster {
  key: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  maxShown: number;
  rowHeight: number;
  devices: Device[];
}

interface MapConnection {
  id: string;
  kind: 'attack' | 'suspicious' | 'normal';
  sourceLabel: string;
  targetLabel: string;
  sourceDeviceId?: string;
  targetDeviceId: string;
  attackType: string;
  shortLabel: string;
  severity: SeverityLevel | 'normal';
  timestamp: string;
  blocked: boolean;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  cx: number;
  cy: number;
  mx: number;
  my: number;
}

function mapDepartmentToWard(dept: string): string {
  const lower = dept.toLowerCase();
  if (lower.includes('radiology')) return 'RADIOLOGY';
  if (
    lower.includes('icu') ||
    lower.includes('emergency') ||
    lower.includes('surgical') ||
    lower.includes('oncology')
  ) {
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
  const events = useDashboardStore((s) => s.events);
  const suspiciousDestinations = useDashboardStore((s) => s.suspiciousDestinations);

  const mapBoxRef = useRef<HTMLDivElement>(null);
  const [mapSize, setMapSize] = useState({ width: 960, height: 520 });
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; baseX: number; baseY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    baseX: 0,
    baseY: 0,
  });

  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('DEV-MRI-01');
  const [selectedLinkId, setSelectedLinkId] = useState<string | null>(null);
  const [hoveredLinkId, setHoveredLinkId] = useState<string | null>(null);
  const [linkScope, setLinkScope] = useState<'all' | 'attacks'>('all');

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [tierFilter, setTierFilter] = useState('all');
  const [riskFilter, setRiskFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    const el = mapBoxRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setMapSize({ width: Math.round(rect.width), height: Math.round(rect.height) });
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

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

  // Recalculate ward geometry cleanly using a consistent logical canvas derived from container aspect
  const svgW = Math.max(820, Math.min(1120, Math.round(mapSize.width * 0.92)));
  const svgH = 540;
  const colGap = 24;
  const sidePad = 20;
  const wardW = Math.floor((svgW - sidePad * 2 - colGap) / 2);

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

    Object.values(groups).forEach((arr) => arr.sort((a, b) => b.riskScore - a.riskScore));

    return [
      {
        key: 'RADIOLOGY',
        label: 'RADIOLOGY',
        x: sidePad,
        y: 96,
        w: wardW,
        h: 214,
        maxShown: 12,
        rowHeight: 40,
        devices: groups.RADIOLOGY,
      },
      {
        key: 'ICU & ACUTE CARE',
        label: 'ICU & ACUTE CARE',
        x: sidePad + wardW + colGap,
        y: 96,
        w: wardW,
        h: 214,
        maxShown: 12,
        rowHeight: 40,
        devices: groups['ICU & ACUTE CARE'],
      },
      {
        key: 'PATHOLOGY LAB',
        label: 'PATHOLOGY LAB',
        x: sidePad,
        y: 328,
        w: wardW,
        h: 192,
        maxShown: 9,
        rowHeight: 44,
        devices: groups['PATHOLOGY LAB'],
      },
      {
        key: 'ADMIN & FACILITIES',
        label: 'ADMIN & FACILITIES',
        x: sidePad + wardW + colGap,
        y: 328,
        w: wardW,
        h: 192,
        maxShown: 9,
        rowHeight: 44,
        devices: groups['ADMIN & FACILITIES'],
      },
    ];
  }, [colGap, devices, sidePad, wardW]);

  // Step 1: Calculate all node positions FIRST before rendering any connectors
  const deviceNodes = useMemo(() => {
    const list: Array<{ x: number; y: number; device: Device }> = [];
    const byId = new Map<string, { x: number; y: number; device: Device }>();
    const byName = new Map<string, { x: number; y: number; device: Device }>();
    const byIp = new Map<string, { x: number; y: number; device: Device }>();

    for (const ward of wardClusters) {
      const shown = ward.devices.slice(0, ward.maxShown);
      const cols = 3;
      const colStep = Math.floor((ward.w - 40) / cols);
      shown.forEach((dev, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const px = ward.x + 28 + col * colStep;
        const py = ward.y + 56 + row * ward.rowHeight;
        const entry = { x: px, y: py, device: dev };
        list.push(entry);
        byId.set(dev.id, entry);
        byName.set(dev.name, entry);
        byIp.set(dev.ipAddress, entry);
      });
    }

    return { list, byId, byName, byIp };
  }, [wardClusters]);

  // External Attacker / Threat Source Nodes + Core PACS/EHR Gateway Node in top strip
  const topNodes = useMemo(() => {
    const attackers = suspiciousDestinations.slice(0, 4);
    const totalTop = attackers.length + 1; // +1 for Core Clinical Gateway (normal mint link)
    const usableW = svgW - sidePad * 2;
    const items = [
      ...attackers.map((dest, idx) => ({
        id: `att-${dest.ip}`,
        type: 'attacker' as const,
        label: dest.ip,
        sublabel: `${dest.category} · ${dest.hitCount} hits`,
        blocked: dest.blocked,
        risk: dest.risk,
        affectedDevices: dest.affectedDevices,
        x: sidePad + ((idx + 0.5) * usableW) / totalTop,
        y: 44,
      })),
      {
        id: 'gw-pacs',
        type: 'gateway' as const,
        label: '10.24.0.15 · PACS/EHR',
        sublabel: 'Authorized Clinical Gateway',
        blocked: false,
        risk: 'low' as const,
        affectedDevices: ['Lab-03', 'Ventilator-01'],
        x: sidePad + ((totalTop - 0.5) * usableW) / totalTop,
        y: 44,
      },
    ];
    return items;
  }, [sidePad, suspiciousDestinations, svgW]);

  // Step 2: Calculate all connection lines AFTER node positions are resolved
  const connections: MapConnection[] = useMemo(() => {
    const list: MapConnection[] = [];
    const seen = new Set<string>();

    const buildCurve = (x1: number, y1: number, x2: number, y2: number, bias: number) => {
      const cx = (x1 + x2) / 2 + bias;
      const cy = (y1 + y2) / 2 - Math.abs(bias) * 0.35;
      const mx = 0.25 * x1 + 0.5 * cx + 0.25 * x2;
      const my = 0.25 * y1 + 0.5 * cy + 0.25 * y2;
      return { x1, y1, x2, y2, cx, cy, mx, my };
    };

    // A. Internal lateral attack connections from telemetry events
    for (const evt of events) {
      if (evt.isFalsePositive) continue;
      const src = deviceNodes.byIp.get(evt.sourceIp);
      if (!src) continue;
      let dst = deviceNodes.byIp.get(evt.destinationIp);
      if (!dst && evt.destinationIp.startsWith('10.24.20.')) {
        dst = deviceNodes.byId.get(evt.deviceId) ?? deviceNodes.byName.get('Scanner-01');
      }
      if (!dst || dst.device.id === src.device.id) continue;

      const id = `lat:${src.device.id}->${dst.device.id}`;
      if (seen.has(id)) continue;
      seen.add(id);

      const isCritical = evt.severity === 'critical' || dst.device.riskScore >= 100;
      const attackType = evt.ruleName.includes('SSH')
        ? 'SSH Brute Force'
        : evt.ruleName.includes('SCAN')
          ? 'Lateral Port Scan'
          : evt.ruleName;

      list.push({
        id,
        kind: isCritical ? 'attack' : 'suspicious',
        sourceLabel: `${src.device.name} (${src.device.ipAddress})`,
        targetLabel: dst.device.name,
        sourceDeviceId: src.device.id,
        targetDeviceId: dst.device.id,
        attackType,
        shortLabel: `${src.device.name} → ${attackType}`,
        severity: evt.severity,
        timestamp: evt.timestamp,
        blocked: dst.device.networkState.activeContainment !== null,
        ...buildCurve(src.x, src.y, dst.x, dst.y, -48),
      });
    }

    // B. External attacker & clinical gateway connections
    topNodes.forEach((node, idx) => {
      for (const devName of node.affectedDevices) {
        const target = deviceNodes.byName.get(devName);
        if (!target) continue;

        const id = `${node.id}->${target.device.id}`;
        if (seen.has(id)) continue;
        seen.add(id);

        const matchingEvt = events.find(
          (e) =>
            e.deviceId === target.device.id &&
            (e.destinationIp === node.label || e.sourceIp === node.label || !e.isFalsePositive),
        );

        if (node.type === 'gateway') {
          list.push({
            id,
            kind: 'normal',
            sourceLabel: node.label,
            targetLabel: target.device.name,
            targetDeviceId: target.device.id,
            attackType: 'Normal HL7 / DICOM Telemetry',
            shortLabel: 'Authorized Telemetry',
            severity: 'normal',
            timestamp: target.device.lastSeen,
            blocked: false,
            ...buildCurve(node.x, node.y + 18, target.x, target.y, idx % 2 === 0 ? -24 : 24),
          });
          continue;
        }

        const isUnderAttack = !node.blocked || target.device.riskScore >= 100;
        list.push({
          id,
          kind: isUnderAttack && !node.blocked ? 'attack' : node.blocked ? 'suspicious' : 'attack',
          sourceLabel: node.label,
          targetLabel: target.device.name,
          targetDeviceId: target.device.id,
          attackType: node.sublabel.split(' · ')[0] ?? 'External Threat',
          shortLabel: node.blocked
            ? `${node.sublabel.split(' · ')[0]} (Blocked)`
            : `${node.sublabel.split(' · ')[0]}`,
          severity: node.risk,
          timestamp: matchingEvt?.timestamp ?? target.device.lastSeen,
          blocked: node.blocked,
          ...buildCurve(node.x, node.y + 18, target.x, target.y, idx % 2 === 0 ? -26 : 26),
        });
      }
    });

    return list;
  }, [deviceNodes, events, topNodes]);

  const visibleConnections = useMemo(() => {
    if (linkScope === 'attacks') {
      return connections.filter((c) => c.kind !== 'normal');
    }
    return connections;
  }, [connections, linkScope]);

  const activeLink = useMemo(() => {
    const id = hoveredLinkId ?? selectedLinkId;
    if (!id) return null;
    return connections.find((c) => c.id === id) ?? null;
  }, [connections, hoveredLinkId, selectedLinkId]);

  const selectedDeviceConnections = useMemo(() => {
    if (!selectedDevice) return [];
    return connections.filter(
      (c) => c.targetDeviceId === selectedDevice.id || c.sourceDeviceId === selectedDevice.id,
    );
  }, [connections, selectedDevice]);

  // Devices table filters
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
    return <LoadingState label="Mapping clinical wards and live threat paths..." />;
  }

  return (
    <div className="space-y-5">
      <PageHeader
        className="mb-2"
        eyebrow="LIVE CONNECTION & ATTACK TOPOLOGY · CLINICAL FLEET"
        title={
          <>
            Clinical fleet across{' '}
            <span className="italic text-tg-mint">{devices.length} endpoints.</span>
          </>
        }
        subtitle="Inspect animated attack paths above ward backgrounds to see exactly which device is affected by whom, then filter the full fleet table below."
      />

      {/* HERO SECTION: Full-Width Tall Connection Map (55–60vh on desktop) + Inspector Side Panel */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-stretch">
        {/* LEFT (9 cols): Interactive SVG Connection-Layer Map */}
        <div className="flex flex-col rounded-card border border-tg-border bg-tg-surface p-4 sm:p-5 lg:col-span-9 lg:min-h-[560px] lg:h-[58vh]">
          {/* Map Header: Title + Legend + Zoom/Pan Controls */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3 border-b border-tg-border pb-3">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <Link2 className="h-3.5 w-3.5 text-tg-coral" />
                <span className="font-mono-label text-tg-textMuted">
                  CONNECTED THREAT LAYER ({visibleConnections.length})
                </span>
              </div>

              {/* Legend */}
              <div className="flex flex-wrap items-center gap-3 font-mono text-[10px] text-tg-textSecondary">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-tg-mint" />
                  Normal
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-tg-amber" />
                  Suspicious
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-tg-coral animate-tg-pulse-dot" />
                  Under Attack
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rotate-45 border border-tg-coral bg-tg-coral/30" />
                  Attacker
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Filter Toggle */}
              <div className="inline-flex rounded-full border border-tg-border bg-tg-surface2 p-0.5">
                <button
                  type="button"
                  onClick={() => setLinkScope('all')}
                  className={cn(
                    'rounded-full px-2.5 py-0.5 font-mono text-[10px]',
                    linkScope === 'all'
                      ? 'bg-tg-mint/15 text-tg-mint'
                      : 'text-tg-textSecondary hover:text-tg-text',
                  )}
                >
                  All Links
                </button>
                <button
                  type="button"
                  onClick={() => setLinkScope('attacks')}
                  className={cn(
                    'rounded-full px-2.5 py-0.5 font-mono text-[10px]',
                    linkScope === 'attacks'
                      ? 'bg-tg-coral/20 text-tg-coral'
                      : 'text-tg-textSecondary hover:text-tg-text',
                  )}
                >
                  Threats Only
                </button>
              </div>

              {/* Zoom / Pan Controls */}
              <div className="inline-flex items-center gap-1 rounded-full border border-tg-border bg-tg-surface2 px-2 py-0.5 font-mono text-[10px] text-tg-textSecondary">
                <button
                  type="button"
                  aria-label="Zoom out"
                  onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.15).toFixed(2)))}
                  className="p-1 hover:text-tg-mint"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <span className="min-w-[36px] text-center">{Math.round(zoom * 100)}%</span>
                <button
                  type="button"
                  aria-label="Zoom in"
                  onClick={() => setZoom((z) => Math.min(1.8, +(z + 0.15).toFixed(2)))}
                  className="p-1 hover:text-tg-mint"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Reset zoom and pan"
                  onClick={() => {
                    setZoom(1);
                    setPan({ x: 0, y: 0 });
                  }}
                  className="p-1 hover:text-tg-mint"
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
              </div>
            </div>
          </div>

          {/* Interactive Map Canvas (no overflow:hidden clipping SVG lines) */}
          <div
            ref={mapBoxRef}
            className="relative flex-1 min-h-0 cursor-grab active:cursor-grabbing select-none rounded-inner border border-tg-border bg-tg-bg/60 p-2"
            onPointerDown={(e) => {
              if ((e.target as HTMLElement).closest('[data-interactive="true"]')) return;
              dragRef.current = {
                active: true,
                startX: e.clientX,
                startY: e.clientY,
                baseX: pan.x,
                baseY: pan.y,
              };
            }}
            onPointerMove={(e) => {
              if (!dragRef.current.active) return;
              setPan({
                x: dragRef.current.baseX + (e.clientX - dragRef.current.startX),
                y: dragRef.current.baseY + (e.clientY - dragRef.current.startY),
              });
            }}
            onPointerUp={() => {
              dragRef.current.active = false;
            }}
            onPointerLeave={() => {
              dragRef.current.active = false;
            }}
          >
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="h-full w-full overflow-visible"
              role="img"
              aria-label="Hospital Ward Device & Threat Topology Map"
            >
              <defs>
                <marker
                  id="arrow-attack"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#FF5A3C" />
                </marker>
                <marker
                  id="arrow-suspicious"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#F2B84B" />
                </marker>
                <marker
                  id="arrow-normal"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="5"
                  markerHeight="5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#7CF2C0" />
                </marker>
              </defs>

              <g
                transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}
                style={{ transformOrigin: `${svgW / 2}px ${svgH / 2}px` }}
              >
                {/* LAYER 1: Backgrounds & Ward Zones (lowest z-order) */}
                <rect
                  x={sidePad}
                  y={10}
                  width={svgW - sidePad * 2}
                  height={72}
                  rx={14}
                  fill="#0E1311"
                  stroke="#1E2623"
                  strokeDasharray="3 3"
                />
                <text
                  x={sidePad + 14}
                  y={24}
                  fill="#8F9A94"
                  fontSize="9"
                  fontFamily="JetBrains Mono, monospace"
                  letterSpacing="0.08em"
                >
                  THREAT ORIGINS / EXTERNAL C2 & CLINICAL GATEWAY
                </text>

                {wardClusters.map((ward) => {
                  const shownCount = Math.min(ward.devices.length, ward.maxShown);
                  const hiddenCount = Math.max(0, ward.devices.length - shownCount);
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
                        x={ward.x + 16}
                        y={ward.y + 24}
                        fill="#8F9A94"
                        fontSize="10"
                        fontFamily="JetBrains Mono, monospace"
                        letterSpacing="0.08em"
                      >
                        {ward.label} · {ward.devices.length}
                      </text>
                      {hiddenCount > 0 && (
                        <text
                          x={ward.x + ward.w - 16}
                          y={ward.y + 24}
                          textAnchor="end"
                          fill="#8F9A94"
                          fontSize="9"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          +{hiddenCount} in table
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* LAYER 2: Dotted Animated Connection Lines (ABOVE backgrounds, BELOW nodes) */}
                <g aria-label="Connector lines layer">
                  {visibleConnections.map((conn) => {
                    const isActive =
                      hoveredLinkId === conn.id ||
                      selectedLinkId === conn.id ||
                      conn.targetDeviceId === selectedDevice?.id ||
                      conn.sourceDeviceId === selectedDevice?.id;
                    const strokeColor =
                      conn.kind === 'attack'
                        ? '#FF5A3C'
                        : conn.kind === 'suspicious'
                          ? '#F2B84B'
                          : '#7CF2C0';
                    const marker =
                      conn.kind === 'attack'
                        ? 'url(#arrow-attack)'
                        : conn.kind === 'suspicious'
                          ? 'url(#arrow-suspicious)'
                          : 'url(#arrow-normal)';
                    const d = `M ${conn.x1} ${conn.y1} Q ${conn.cx} ${conn.cy} ${conn.x2} ${conn.y2}`;
                    const pillW = Math.max(76, conn.shortLabel.length * 5.4 + 14);

                    return (
                      <g
                        key={conn.id}
                        data-interactive="true"
                        className="cursor-pointer"
                        style={{ opacity: hoveredLinkId && hoveredLinkId !== conn.id ? 0.3 : 1 }}
                        onMouseEnter={() => setHoveredLinkId(conn.id)}
                        onMouseLeave={() => setHoveredLinkId(null)}
                        onClick={() => {
                          setSelectedLinkId(conn.id);
                          setSelectedDeviceId(conn.targetDeviceId);
                        }}
                      >
                        {/* Dark contrast halo so dotted lines never blend into ward borders */}
                        <path
                          d={d}
                          fill="none"
                          stroke="#0B0F0E"
                          strokeWidth={5}
                          strokeOpacity={0.85}
                        />
                        <path
                          d={d}
                          fill="none"
                          stroke={strokeColor}
                          strokeWidth={isActive ? 2.4 : 1.7}
                          strokeDasharray="5 4"
                          markerEnd={marker}
                          className={conn.kind === 'attack' ? 'animate-tg-dash' : undefined}
                        />
                        {/* Midpoint attack-type label */}
                        <g transform={`translate(${conn.mx}, ${conn.my})`}>
                          <rect
                            x={-pillW / 2}
                            y={-9}
                            width={pillW}
                            height={18}
                            rx={9}
                            fill="#0B0F0E"
                            fillOpacity={0.94}
                            stroke={strokeColor}
                            strokeOpacity={isActive ? 0.95 : 0.55}
                            strokeWidth={1}
                          />
                          <text
                            x={0}
                            y={3}
                            textAnchor="middle"
                            fill="#E9E4D8"
                            fontSize="8.5"
                            fontFamily="JetBrains Mono, monospace"
                          >
                            {conn.shortLabel}
                          </text>
                        </g>
                      </g>
                    );
                  })}
                </g>

                {/* LAYER 3: Nodes (Attacker & Gateway Nodes + Device Nodes rendered ABOVE lines) */}
                <g aria-label="Nodes layer">
                  {topNodes.map((node) => {
                    const isAttacker = node.type === 'attacker';
                    const accent = !isAttacker
                      ? '#7CF2C0'
                      : node.blocked
                        ? '#F2B84B'
                        : '#FF5A3C';
                    return (
                      <g
                        key={node.id}
                        data-interactive="true"
                        className="cursor-pointer"
                        onClick={() => {
                          const targetName = node.affectedDevices[0];
                          const dev = targetName ? deviceNodes.byName.get(targetName) : undefined;
                          if (dev) setSelectedDeviceId(dev.device.id);
                          setSelectedLinkId(null);
                        }}
                      >
                        {isAttacker && !node.blocked && (
                          <circle
                            cx={node.x}
                            cy={node.y + 8}
                            r={16}
                            fill="none"
                            stroke="#FF5A3C"
                            strokeWidth={1.2}
                            style={{ transformOrigin: `${node.x}px ${node.y + 8}px` }}
                            className="animate-tg-pulse-ring"
                          />
                        )}
                        <rect
                          x={node.x - 68}
                          y={node.y - 8}
                          width={136}
                          height={32}
                          rx={10}
                          fill="#1A211E"
                          stroke={accent}
                          strokeWidth={1.3}
                        />
                        {isAttacker && (
                          <polygon
                            points={`${node.x - 54},${node.y + 2} ${node.x - 48},${node.y + 8} ${node.x - 54},${node.y + 14} ${node.x - 60},${node.y + 8}`}
                            fill={accent}
                          />
                        )}
                        <text
                          x={isAttacker ? node.x + 6 : node.x}
                          y={node.y + 6}
                          textAnchor="middle"
                          fill="#E9E4D8"
                          fontSize="9.5"
                          fontFamily="JetBrains Mono, monospace"
                          fontWeight="600"
                        >
                          {node.label}
                        </text>
                        <text
                          x={isAttacker ? node.x + 6 : node.x}
                          y={node.y + 18}
                          textAnchor="middle"
                          fill={accent}
                          fontSize="8"
                          fontFamily="Inter, sans-serif"
                        >
                          {isAttacker ? (node.blocked ? 'Attacker · Blocked' : 'Attacker · Active') : 'Clinical Gateway'}
                        </text>
                      </g>
                    );
                  })}

                  {deviceNodes.list.map(({ x, y, device }) => {
                    const color = getDotColor(device);
                    const isSelected = selectedDevice?.id === device.id;
                    const isCritical = device.riskScore >= APP_CONFIG.incidentThreshold;

                    return (
                      <g
                        key={device.id}
                        data-interactive="true"
                        tabIndex={0}
                        role="button"
                        aria-label={`${device.name} risk ${device.riskScore}`}
                        className="cursor-pointer focus:outline-none"
                        onClick={() => {
                          setSelectedDeviceId(device.id);
                          setSelectedLinkId(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedDeviceId(device.id);
                            setSelectedLinkId(null);
                          }
                        }}
                      >
                        {isCritical && (
                          <circle
                            cx={x}
                            cy={y}
                            r={10}
                            fill="none"
                            stroke={color}
                            strokeWidth={1.3}
                            style={{ transformOrigin: `${x}px ${y}px` }}
                            className="animate-tg-pulse-ring"
                          />
                        )}
                        {isSelected && (
                          <circle
                            cx={x}
                            cy={y}
                            r={11.5}
                            fill="none"
                            stroke="#7CF2C0"
                            strokeWidth={1.7}
                          />
                        )}
                        <circle
                          cx={x}
                          cy={y}
                          r={6.5}
                          fill={color}
                          stroke="#0B0F0E"
                          strokeWidth={1.5}
                        />
                        <rect
                          x={x + 10}
                          y={y - 7}
                          width={device.name.length * 6.1 + 8}
                          height={15}
                          rx={4}
                          fill="#0B0F0E"
                          fillOpacity={0.78}
                        />
                        <text
                          x={x + 14}
                          y={y + 4}
                          fill={isSelected ? '#E9E4D8' : '#A9B2AD'}
                          fontSize="10"
                          fontFamily="Inter, sans-serif"
                          fontWeight={isSelected ? '600' : '500'}
                        >
                          {device.name}
                        </text>
                      </g>
                    );
                  })}
                </g>
              </g>
            </svg>

            <div className="pointer-events-none absolute right-3 bottom-2.5 flex items-center gap-1.5 rounded-full border border-tg-border bg-tg-surface/90 px-2.5 py-1 font-mono text-[9px] text-tg-textMuted">
              <Maximize2 className="h-3 w-3" />
              <span>Drag to pan · Click node or line to inspect</span>
            </div>
          </div>
        </div>

        {/* RIGHT (3 cols): Hover/Click Node & Link Details Side Panel */}
        <aside className="flex flex-col justify-between rounded-card border border-tg-border bg-tg-surface p-5 lg:col-span-3 lg:min-h-[560px] lg:h-[58vh]">
          {activeLink ? (
            <>
              <div className="space-y-4 overflow-y-auto pr-1">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-label text-tg-coral">CONNECTION INSPECTOR</span>
                    <StatusBadge
                      tone={
                        activeLink.kind === 'attack'
                          ? 'coral'
                          : activeLink.kind === 'suspicious'
                            ? 'amber'
                            : 'mint'
                      }
                    >
                      {activeLink.severity.toUpperCase()}
                    </StatusBadge>
                  </div>
                  <h2 className="mt-2 font-display text-[22px] font-medium leading-tight text-tg-text">
                    {activeLink.attackType}
                  </h2>
                  <p className="mt-1 font-mono text-[11px] text-tg-textMuted">
                    Observed {formatRelativeTime(activeLink.timestamp)}
                  </p>
                </div>

                <div className="space-y-2.5 rounded-inner border border-tg-border bg-tg-surface2 p-3.5 text-[12px]">
                  <div>
                    <div className="font-mono text-[9px] uppercase tracking-[0.08em] text-tg-textMuted">
                      ATTACKER / SOURCE
                    </div>
                    <div className="mt-0.5 font-mono text-[12px] font-semibold text-tg-coral">
                      {activeLink.sourceLabel}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-tg-textMuted">
                    <ArrowRight className="h-3.5 w-3.5 text-tg-mint" />
                    <span className="font-mono text-[10px]">TARGETING</span>
                  </div>
                  <div>
                    <div className="font-mono text-[9px] uppercase tracking-[0.08em] text-tg-textMuted">
                      AFFECTED DEVICE
                    </div>
                    <div className="mt-0.5 text-[13px] font-semibold text-tg-text">
                      {activeLink.targetLabel}
                    </div>
                  </div>
                  <div className="flex items-center justify-between border-t border-tg-border pt-2">
                    <span className="text-tg-textSecondary">Enforcement</span>
                    <StatusBadge tone={activeLink.blocked ? 'mint' : 'coral'}>
                      {activeLink.blocked ? 'ACL Blocked' : 'Active Flow'}
                    </StatusBadge>
                  </div>
                </div>
              </div>

              <div className="mt-4 space-y-2 border-t border-tg-border pt-3">
                <button
                  type="button"
                  onClick={() => navigate(`/app/devices/${activeLink.targetDeviceId}`)}
                  className="flex h-10 w-full items-center justify-center rounded-full border border-tg-mint/55 bg-tg-mint/12 px-4 text-[12px] font-semibold text-tg-mint hover:bg-tg-mint/20"
                >
                  Inspect Affected Device
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedLinkId(null)}
                  className="flex h-9 w-full items-center justify-center rounded-full border border-tg-borderStrong bg-tg-surface2 px-4 text-[11px] font-medium text-tg-textSecondary hover:text-tg-text"
                >
                  Back to Device Summary
                </button>
              </div>
            </>
          ) : selectedDevice ? (
            <>
              <div className="space-y-4 overflow-y-auto pr-1">
                <div>
                  <div className="font-mono-label text-tg-textMuted">
                    {selectedDevice.department.toUpperCase()}
                  </div>
                  <h2 className="mt-1.5 font-display text-[26px] font-medium leading-tight text-tg-text">
                    {selectedDevice.name}
                  </h2>
                  <p className="mt-1 font-mono text-[11px] text-tg-textSecondary">
                    {selectedDevice.ipAddress} · {selectedDevice.networkState.vlan}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-inner border border-tg-border bg-tg-surface2 p-3">
                    <div className="font-mono-label text-tg-textMuted">RISK</div>
                    <div
                      className={cn(
                        'mt-1 font-display text-[24px] font-medium leading-none',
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
                  <div className="rounded-inner border border-tg-border bg-tg-surface2 p-3">
                    <div className="font-mono-label text-tg-textMuted">REQ/MIN</div>
                    <div className="mt-1 font-display text-[24px] font-medium leading-none text-tg-amber">
                      <CountUp value={selectedDevice.currentReqPerMin} />
                    </div>
                  </div>
                </div>

                <div className="rounded-inner border border-tg-border bg-tg-surface2/80 p-3">
                  <div className="mb-2 font-mono text-[10px] uppercase tracking-[0.08em] text-tg-textMuted">
                    ACTIVE CONNECTIONS ({selectedDeviceConnections.length})
                  </div>
                  {selectedDeviceConnections.length === 0 ? (
                    <p className="text-[11px] text-tg-textSecondary">
                      No active threat links targeting this endpoint.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {selectedDeviceConnections.map((lnk) => (
                        <button
                          key={lnk.id}
                          type="button"
                          onClick={() => setSelectedLinkId(lnk.id)}
                          className="w-full rounded-inner border border-tg-border bg-tg-bg/60 p-2 text-left text-[11px] hover:border-tg-coral/60"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate font-mono text-tg-text">
                              {lnk.sourceLabel}
                            </span>
                            <StatusBadge
                              tone={
                                lnk.kind === 'attack'
                                  ? 'coral'
                                  : lnk.kind === 'suspicious'
                                    ? 'amber'
                                    : 'mint'
                              }
                            >
                              {lnk.kind}
                            </StatusBadge>
                          </div>
                          <div className="mt-0.5 text-[10px] text-tg-textSecondary">
                            {lnk.attackType} · {formatRelativeTime(lnk.timestamp)}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {(selectedDevice.inUse || selectedDevice.safetyTier === 3) && (
                  <div className="rounded-inner border border-tg-amber/30 bg-tg-amber/10 p-3 text-[11px] leading-[17px] text-tg-amber">
                    {selectedDevice.usageContext}.{' '}
                    {selectedDevice.safetyTier === 3 && selectedDevice.inUse
                      ? 'Full isolation disabled during active patient care.'
                      : `Tier ${selectedDevice.safetyTier} protection active.`}
                  </div>
                )}
              </div>

              <div className="mt-4 space-y-2 border-t border-tg-border pt-3">
                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      selectedIncident
                        ? `/app/incidents/${selectedIncident.id}`
                        : `/app/devices/${selectedDevice.id}`,
                    )
                  }
                  className="flex h-10 w-full items-center justify-center rounded-full border border-tg-mint/55 bg-tg-mint/12 px-4 text-[12px] font-semibold text-tg-mint hover:bg-tg-mint/20"
                >
                  {selectedIncident ? 'Open investigation' : 'Open device details'}
                </button>
                {selectedIncident && (
                  <Link
                    to={`/app/devices/${selectedDevice.id}`}
                    className="flex h-9 w-full items-center justify-center rounded-full border border-tg-borderStrong bg-tg-surface2 px-4 text-[11px] font-medium text-tg-textSecondary hover:text-tg-text"
                  >
                    Inspect telemetry & network
                  </Link>
                )}
              </div>
            </>
          ) : (
            <EmptyState
              title="Select a device or link"
              description="Click any endpoint or dotted threat path on the topology map."
            />
          )}
        </aside>
      </section>

      {/* BELOW MAP: Full-Width Devices Filter Toolbar + Asset Inventory Table */}
      <section className="space-y-4">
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
              {filteredDevices.length} OF {devices.length} ENDPOINTS
            </span>
          }
        />

        <DataTable
          columns={columns}
          data={filteredDevices}
          rowKey={(d) => d.id}
          onRowClick={(d) => navigate(`/app/devices/${d.id}`)}
        />
      </section>
    </div>
  );
}
