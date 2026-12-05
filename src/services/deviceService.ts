import { createInitialDevices } from '@/mocks/devices';
import type { Device } from '@/types/device';
import { apiClient, DATA_MODE } from './api';

export const deviceService = {
  async getDevices(): Promise<Device[]> {
    if (DATA_MODE === 'api') {
      return apiClient.get<Device[]>('/devices');
    }
    return createInitialDevices();
  },

  async getDeviceById(id: string): Promise<Device | null> {
    if (DATA_MODE === 'api') {
      return apiClient.get<Device>(`/devices/${id}`);
    }
    const devices = createInitialDevices();
    return devices.find((d) => d.id === id) ?? null;
  },
};
