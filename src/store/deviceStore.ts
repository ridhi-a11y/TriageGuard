import { create } from 'zustand';
import { createInitialDevices } from '@/mocks/devices';
import { deviceService } from '@/services/deviceService';
import type { Device, DeviceNetworkState, DeviceStatus } from '@/types/device';

interface DeviceStoreState {
  devices: Device[];
  loading: boolean;
  error: string | null;
  fetchDevices: () => Promise<void>;
  updateDevice: (id: string, patch: Partial<Device>) => void;
  applyNetworkState: (id: string, networkState: DeviceNetworkState, status?: DeviceStatus) => void;
  resetDevices: () => void;
}

export const useDeviceStore = create<DeviceStoreState>((set) => ({
  devices: [],
  loading: false,
  error: null,

  fetchDevices: async () => {
    set({ loading: true, error: null });
    try {
      const devices = await deviceService.getDevices();
      set({ devices, loading: false });
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : 'Failed to load device inventory',
        loading: false,
      });
    }
  },

  updateDevice: (id, patch) =>
    set((s) => ({
      devices: s.devices.map((d) => (d.id === id ? { ...d, ...patch } : d)),
    })),

  applyNetworkState: (id, networkState, status) =>
    set((s) => ({
      devices: s.devices.map((d) =>
        d.id === id
          ? {
              ...d,
              networkState,
              status: status ?? d.status,
              lastSeen: new Date().toISOString(),
            }
          : d,
      ),
    })),

  resetDevices: () => set({ devices: createInitialDevices(), error: null }),
}));
