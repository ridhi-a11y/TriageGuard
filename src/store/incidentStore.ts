import { create } from 'zustand';
import { createInitialIncidents } from '@/mocks/incidents';
import { incidentService } from '@/services/incidentService';
import type { Incident, IncidentApprovalState, IncidentStatus } from '@/types/incident';

interface IncidentStoreState {
  incidents: Incident[];
  loading: boolean;
  error: string | null;
  fetchIncidents: () => Promise<void>;
  upsertIncident: (incident: Incident) => void;
  updateIncidentStatus: (id: string, status: IncidentStatus, approvalState?: IncidentApprovalState) => void;
  resetIncidents: () => void;
}

export const useIncidentStore = create<IncidentStoreState>((set) => ({
  incidents: [],
  loading: false,
  error: null,

  fetchIncidents: async () => {
    set({ loading: true, error: null });
    try {
      const incidents = await incidentService.getIncidents();
      set({ incidents, loading: false });
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : 'Failed to load incidents',
        loading: false,
      });
    }
  },

  upsertIncident: (incident) =>
    set((s) => {
      const exists = s.incidents.some((item) => item.id === incident.id);
      if (exists) {
        return {
          incidents: s.incidents.map((item) => (item.id === incident.id ? incident : item)),
        };
      }
      return {
        incidents: [incident, ...s.incidents],
      };
    }),

  updateIncidentStatus: (id, status, approvalState) =>
    set((s) => ({
      incidents: s.incidents.map((inc) =>
        inc.id === id
          ? {
              ...inc,
              status,
              approvalState: approvalState ?? inc.approvalState,
              updatedAt: new Date().toISOString(),
            }
          : inc,
      ),
    })),

  resetIncidents: () => set({ incidents: createInitialIncidents(), error: null }),
}));
