import { create } from 'zustand';
import {
  createInitialAuditLogs,
  createInitialCircuitBreaker,
  createInitialSafetyControls,
  createInitialSafetyEvents,
} from '@/mocks/auditLogs';
import { playbookService } from '@/services/playbookService';
import type {
  AuditLogRecord,
  CircuitBreakerState,
  SafetyControl,
  SafetyEvent,
} from '@/types/playbook';
import { APP_CONFIG } from '@/utils/constants';
import { computeAuditHash, verifyAuditChain } from '@/utils/hashChain';

export interface ToastItem {
  id: string;
  title: string;
  message: string;
  variant: 'info' | 'success' | 'warning' | 'error';
  simulated?: boolean;
}

export type EnvironmentMode = 'simulation' | 'shadow';
export type ConnectionState = 'connected' | 'reconnecting' | 'disconnected' | 'simulated';

interface SystemStoreState {
  selectedHospital: string;
  environmentMode: EnvironmentMode;
  wsStatus: ConnectionState;
  sidebarCollapsed: boolean;
  mobileNavOpen: boolean;
  auditLogs: AuditLogRecord[];
  auditChainVerified: boolean | null;
  lastChainCheckAt: string | null;
  safetyControls: SafetyControl[];
  safetyEvents: SafetyEvent[];
  circuitBreaker: CircuitBreakerState;
  toasts: ToastItem[];
  notificationsUnread: number;
  settings: {
    autoRefreshSec: number;
    denseTables: boolean;
    notifyCriticalIncidents: boolean;
    notifySafetyBlocks: boolean;
    notifyCircuitBreaker: boolean;
  };
  setHospital: (hospital: string) => void;
  setEnvironmentMode: (mode: EnvironmentMode) => void;
  setWsStatus: (status: ConnectionState) => void;
  toggleSidebar: () => void;
  setMobileNavOpen: (open: boolean) => void;
  loadSafetyAndAudit: () => Promise<void>;
  appendAuditRecord: (
    draft: Omit<AuditLogRecord, 'previousHash' | 'hash' | 'integrityStatus'>,
  ) => Promise<AuditLogRecord>;
  markAuditReversed: (targetId: string, rollbackId: string) => void;
  verifyAuditLogs: () => Promise<{ allValid: boolean; tamperedCount: number }>;
  toggleSafetyControl: (id: string) => void;
  addSafetyEvent: (event: SafetyEvent) => void;
  recordContainmentForBreaker: (timestampIso: string) => boolean;
  resetCircuitBreaker: () => void;
  resetSafetyAndAudit: () => Promise<void>;
  addToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
  clearUnreadNotifications: () => void;
  updateSettings: (partial: Partial<SystemStoreState['settings']>) => void;
}

const GENESIS_HASH = '0000000000000000000000000000000000000000000000000000000000000000';

export const useSystemStore = create<SystemStoreState>((set, get) => ({
  selectedHospital: APP_CONFIG.defaultHospital,
  environmentMode: 'simulation',
  wsStatus: 'simulated',
  sidebarCollapsed: false,
  mobileNavOpen: false,
  auditLogs: [],
  auditChainVerified: null,
  lastChainCheckAt: null,
  safetyControls: createInitialSafetyControls(),
  safetyEvents: createInitialSafetyEvents(),
  circuitBreaker: createInitialCircuitBreaker(),
  toasts: [],
  notificationsUnread: 3,
  settings: {
    autoRefreshSec: 15,
    denseTables: false,
    notifyCriticalIncidents: true,
    notifySafetyBlocks: true,
    notifyCircuitBreaker: true,
  },

  setHospital: (hospital) => set({ selectedHospital: hospital }),
  setEnvironmentMode: (mode) => set({ environmentMode: mode }),
  setWsStatus: (wsStatus) => set({ wsStatus }),
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setMobileNavOpen: (mobileNavOpen) => set({ mobileNavOpen }),

  loadSafetyAndAudit: async () => {
    const logs = await playbookService.getAuditLogs();
    set({
      auditLogs: logs,
      auditChainVerified: null,
      lastChainCheckAt: null,
    });
  },

  appendAuditRecord: async (draft) => {
    const current = get().auditLogs;
    const prevHash = current.length > 0 ? current[current.length - 1].hash : GENESIS_HASH;
    const base = {
      ...draft,
      previousHash: prevHash,
    };
    const hash = await computeAuditHash(base);
    const created: AuditLogRecord = {
      ...base,
      hash,
      integrityStatus: 'unverified',
    };
    set((s) => ({
      auditLogs: [...s.auditLogs, created],
      auditChainVerified: null,
    }));
    return created;
  },

  markAuditReversed: (targetId, rollbackId) =>
    set((s) => ({
      auditLogs: s.auditLogs.map((log) =>
        log.id === targetId
          ? {
              ...log,
              rolledBackByActionId: rollbackId,
            }
          : log,
      ),
    })),

  verifyAuditLogs: async () => {
    const logs = get().auditLogs;
    const result = await verifyAuditChain(logs);
    const verifiedSet = new Set(result.verifiedIds);
    const tamperedSet = new Set(result.tamperedIds);
    set({
      auditLogs: logs.map((log) => ({
        ...log,
        integrityStatus: tamperedSet.has(log.id)
          ? 'tampered'
          : verifiedSet.has(log.id)
            ? 'verified'
            : 'unverified',
      })),
      auditChainVerified: result.allValid,
      lastChainCheckAt: new Date().toISOString(),
    });
    return { allValid: result.allValid, tamperedCount: result.tamperedIds.length };
  },

  toggleSafetyControl: (id) =>
    set((s) => ({
      safetyControls: s.safetyControls.map((ctrl) => {
        if (ctrl.id !== id) return ctrl;
        const nextEnabled = !ctrl.enabled;
        return {
          ...ctrl,
          enabled: nextEnabled,
          statusText:
            ctrl.id === 'full-isolation-approval'
              ? nextEnabled
                ? 'REQUIRED'
                : 'BYPASSED'
              : ctrl.id === 'circuit-breaker'
                ? nextEnabled
                  ? s.circuitBreaker.status === 'tripped'
                    ? 'ACTIVE'
                    : 'ARMED'
                  : 'DISABLED'
                : nextEnabled
                  ? 'ENABLED'
                  : 'DISABLED',
        };
      }),
    })),

  addSafetyEvent: (event) =>
    set((s) => ({
      safetyEvents: [event, ...s.safetyEvents],
      notificationsUnread: s.notificationsUnread + 1,
    })),

  recordContainmentForBreaker: (timestampIso) => {
    const breakerCtrl = get().safetyControls.find((c) => c.id === 'circuit-breaker');
    if (breakerCtrl && !breakerCtrl.enabled) return false;

    const breaker = get().circuitBreaker;
    const cutoff = Date.now() - breaker.windowMinutes * 60_000;
    const recent = [...breaker.recentContainmentTimestamps, timestampIso].filter(
      (ts) => new Date(ts).getTime() >= cutoff,
    );
    const tripped = recent.length >= breaker.threshold;

    set((s) => ({
      circuitBreaker: {
        ...s.circuitBreaker,
        recentContainmentTimestamps: recent,
        containmentCountInWindow: recent.length,
        status: tripped ? 'tripped' : s.circuitBreaker.status,
        lastActivation: tripped ? timestampIso : s.circuitBreaker.lastActivation,
        pauseReason: tripped
          ? `${recent.length} containment actions detected within ${breaker.windowMinutes} minutes.`
          : s.circuitBreaker.pauseReason,
      },
      safetyControls: s.safetyControls.map((c) =>
        c.id === 'circuit-breaker'
          ? { ...c, statusText: tripped ? 'ACTIVE' : c.enabled ? 'ARMED' : 'DISABLED' }
          : c,
      ),
    }));

    return tripped;
  },

  resetCircuitBreaker: () =>
    set((s) => ({
      circuitBreaker: {
        ...s.circuitBreaker,
        status: 'armed',
        containmentCountInWindow: 0,
        recentContainmentTimestamps: [],
        pauseReason: null,
      },
      safetyControls: s.safetyControls.map((c) =>
        c.id === 'circuit-breaker'
          ? { ...c, statusText: c.enabled ? 'ARMED' : 'DISABLED' }
          : c,
      ),
    })),

  resetSafetyAndAudit: async () => {
    const logs = await createInitialAuditLogs();
    set({
      auditLogs: logs,
      auditChainVerified: null,
      lastChainCheckAt: null,
      safetyControls: createInitialSafetyControls(),
      safetyEvents: createInitialSafetyEvents(),
      circuitBreaker: createInitialCircuitBreaker(),
      notificationsUnread: 3,
    });
  },

  addToast: (toast) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    set((s) => ({
      toasts: [...s.toasts.slice(-3), { ...toast, id }],
    }));
    window.setTimeout(() => {
      get().dismissToast(id);
    }, 5000);
  },

  dismissToast: (id) =>
    set((s) => ({
      toasts: s.toasts.filter((t) => t.id !== id),
    })),

  clearUnreadNotifications: () => set({ notificationsUnread: 0 }),

  updateSettings: (partial) =>
    set((s) => ({
      settings: { ...s.settings, ...partial },
    })),
}));
