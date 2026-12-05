import { createInitialIncidents } from '@/mocks/incidents';
import type { Incident, IncidentStatus } from '@/types/incident';
import { apiClient, DATA_MODE } from './api';

export const incidentService = {
  async getIncidents(): Promise<Incident[]> {
    if (DATA_MODE === 'api') {
      return apiClient.get<Incident[]>('/incidents');
    }
    return createInitialIncidents();
  },

  async getIncidentById(id: string): Promise<Incident | null> {
    if (DATA_MODE === 'api') {
      return apiClient.get<Incident>(`/incidents/${id}`);
    }
    const list = createInitialIncidents();
    return list.find((item) => item.id === id) ?? null;
  },

  async updateIncidentStatus(id: string, status: IncidentStatus): Promise<{ id: string; status: IncidentStatus }> {
    if (DATA_MODE === 'api') {
      return apiClient.post<{ id: string; status: IncidentStatus }>(`/incidents/${id}/status`, { status });
    }
    return { id, status };
  },
};
