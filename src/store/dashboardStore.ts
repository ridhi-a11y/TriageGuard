import { create } from 'zustand';
import {
  createInitialCusumSeries,
  createInitialEvents,
  createInitialSuspiciousDestinations,
  createTrafficSeries,
} from '@/mocks/events';
import type {
  CusumDataPoint,
  SuspiciousDestination,
  TelemetryEvent,
  TrafficPoint,
} from '@/types/event';
import type { AttackScenarioId } from '@/utils/constants';

export interface ActivityFeedItem {
  id: string;
  timestamp: string;
  description: string;
  deviceName: string;
  badgeText: 'Simulated' | 'Success' | 'Blocked' | 'Reversed' | 'Info';
  badgeTone: 'amber' | 'green' | 'red' | 'blue';
}

interface DashboardStoreState {
  events: TelemetryEvent[];
  cusumSeries: CusumDataPoint[];
  trafficRange: '1H' | '6H' | '24H';
  trafficSeries: TrafficPoint[];
  suspiciousDestinations: SuspiciousDestination[];
  recentActivity: ActivityFeedItem[];
  activeScenario: AttackScenarioId | null;
  initialized: boolean;
  setInitialized: (val: boolean) => void;
  setTrafficRange: (range: '1H' | '6H' | '24H') => void;
  prependEvent: (event: TelemetryEvent) => void;
  appendCusumPoint: (point: CusumDataPoint) => void;
  addActivity: (item: ActivityFeedItem) => void;
  markDestinationBlocked: (ip: string, blocked: boolean) => void;
  addSuspiciousDestination: (dest: SuspiciousDestination) => void;
  setActiveScenario: (scenario: AttackScenarioId | null) => void;
  bumpTrafficPoint: (eventsDelta: number, outboundDeltaMbps: number) => void;
  resetDashboardFeeds: () => void;
}

const now = Date.now();
const minsAgo = (m: number) => new Date(now - m * 60_000).toISOString();

function createInitialActivity(): ActivityFeedItem[] {
  return [
    {
      id: 'FEED-104',
      timestamp: minsAgo(2),
      description: 'Simulation active: Telemetry stream healthy',
      deviceName: 'System',
      badgeText: 'Simulated',
      badgeTone: 'amber',
    },
    {
      id: 'FEED-103',
      timestamp: minsAgo(6),
      description: 'L5 Full Isolation blocked by In-Use Lock',
      deviceName: 'MRI-01',
      badgeText: 'Blocked',
      badgeTone: 'red',
    },
    {
      id: 'FEED-102',
      timestamp: minsAgo(12),
      description: 'L2 Block Malicious Destinations',
      deviceName: 'MRI-01',
      badgeText: 'Success',
      badgeTone: 'green',
    },
    {
      id: 'FEED-101',
      timestamp: minsAgo(19),
      description: 'L1 Rate Limit Applied (500 Kbps)',
      deviceName: 'Pump-04',
      badgeText: 'Simulated',
      badgeTone: 'amber',
    },
    {
      id: 'FEED-100',
      timestamp: minsAgo(28),
      description: 'L0 Observe and Tag Applied',
      deviceName: 'Monitor-02',
      badgeText: 'Info',
      badgeTone: 'blue',
    },
  ];
}

export const useDashboardStore = create<DashboardStoreState>((set) => ({
  events: createInitialEvents(),
  cusumSeries: createInitialCusumSeries(),
  trafficRange: '1H',
  trafficSeries: createTrafficSeries('1H'),
  suspiciousDestinations: createInitialSuspiciousDestinations(),
  recentActivity: createInitialActivity(),
  activeScenario: null,
  initialized: false,

  setInitialized: (initialized) => set({ initialized }),

  setTrafficRange: (trafficRange) =>
    set({
      trafficRange,
      trafficSeries: createTrafficSeries(trafficRange),
    }),

  prependEvent: (event) =>
    set((s) => ({
      events: [event, ...s.events],
    })),

  appendCusumPoint: (point) =>
    set((s) => ({
      cusumSeries: [...s.cusumSeries.slice(-15), point],
    })),

  addActivity: (item) =>
    set((s) => ({
      recentActivity: [item, ...s.recentActivity.slice(0, 14)],
    })),

  markDestinationBlocked: (ip, blocked) =>
    set((s) => ({
      suspiciousDestinations: s.suspiciousDestinations.map((d) =>
        d.ip === ip ? { ...d, blocked } : d,
      ),
    })),

  addSuspiciousDestination: (dest) =>
    set((s) => {
      const existing = s.suspiciousDestinations.find((d) => d.ip === dest.ip);
      if (existing) {
        return {
          suspiciousDestinations: s.suspiciousDestinations.map((d) =>
            d.ip === dest.ip
              ? {
                  ...d,
                  hitCount: d.hitCount + dest.hitCount,
                  affectedDevices: Array.from(
                    new Set([...d.affectedDevices, ...dest.affectedDevices]),
                  ),
                }
              : d,
          ),
        };
      }
      return {
        suspiciousDestinations: [dest, ...s.suspiciousDestinations],
      };
    }),

  setActiveScenario: (activeScenario) => set({ activeScenario }),

  bumpTrafficPoint: (eventsDelta, outboundDeltaMbps) =>
    set((s) => {
      const latest = s.trafficSeries[s.trafficSeries.length - 1];
      const nowLabel = new Date().toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });
      const next: TrafficPoint = {
        time: nowLabel,
        currentEventsPerMin: Math.max(15, (latest?.currentEventsPerMin ?? 65) + eventsDelta),
        previousEventsPerMin: latest?.previousEventsPerMin ?? 45,
        inboundMbps: (latest?.inboundMbps ?? 52) + Math.round(outboundDeltaMbps * 0.4),
        outboundMbps: Math.max(12, (latest?.outboundMbps ?? 48) + outboundDeltaMbps),
      };
      return {
        trafficSeries: [...s.trafficSeries.slice(-11), next],
      };
    }),

  resetDashboardFeeds: () =>
    set({
      events: createInitialEvents(),
      cusumSeries: createInitialCusumSeries(),
      trafficRange: '1H',
      trafficSeries: createTrafficSeries('1H'),
      suspiciousDestinations: createInitialSuspiciousDestinations(),
      recentActivity: createInitialActivity(),
      activeScenario: null,
    }),
}));
