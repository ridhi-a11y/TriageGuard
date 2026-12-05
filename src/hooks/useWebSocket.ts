import { useEffect, useRef } from 'react';
import { TriageWebSocketClient } from '@/services/websocket';
import { useDashboardStore } from '@/store/dashboardStore';
import { useIncidentStore } from '@/store/incidentStore';
import { useSystemStore } from '@/store/systemStore';
import type { TelemetryEvent } from '@/types/event';
import type { Incident } from '@/types/incident';

export function useWebSocket(): void {
  const setWsStatus = useSystemStore((s) => s.setWsStatus);
  const prependEvent = useDashboardStore((s) => s.prependEvent);
  const upsertIncident = useIncidentStore((s) => s.upsertIncident);
  const clientRef = useRef<TriageWebSocketClient | null>(null);

  useEffect(() => {
    const client = new TriageWebSocketClient(
      (msg) => {
        if (msg.type === 'telemetry_event' && msg.payload) {
          prependEvent(msg.payload as TelemetryEvent);
        } else if (msg.type === 'incident_update' && msg.payload) {
          upsertIncident(msg.payload as Incident);
        }
      },
      (status) => {
        setWsStatus(status);
      },
    );

    clientRef.current = client;
    client.connect();

    return () => {
      client.disconnect();
      clientRef.current = null;
    };
  }, [prependEvent, setWsStatus, upsertIncident]);
}
