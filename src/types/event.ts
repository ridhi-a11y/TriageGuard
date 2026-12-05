import type { SeverityLevel } from './incident';

export type DetectionMethod = 'rule' | 'cusum' | 'correlation';

export interface TelemetryEvent {
  id: string;
  timestamp: string;
  deviceId: string;
  deviceName: string;
  sourceIp: string;
  destinationIp: string;
  protocol: 'DICOM' | 'HL7' | 'TCP' | 'HTTPS' | 'SSH' | 'DNS' | 'MQTT';
  port: number;
  bytesTransferred: number;
  requestsPerMin: number;
  detectionMethod: DetectionMethod;
  ruleName: string;
  severity: SeverityLevel;
  severityScore: number;
  confidence: number;
  isFalsePositive: boolean;
  linkedIncidentId?: string;
  description: string;
  isSimulated?: boolean;
}

export interface CusumDataPoint {
  time: string;
  deviceId: string;
  deviceName: string;
  baseline: number;
  observed: number;
  cusumValue: number;
  threshold: number;
  isAnomaly: boolean;
  isConfirmedIncident: boolean;
}

export interface TrafficPoint {
  time: string;
  currentEventsPerMin: number;
  previousEventsPerMin: number;
  inboundMbps: number;
  outboundMbps: number;
}

export interface SuspiciousDestination {
  ip: string;
  asn: string;
  category: string;
  risk: SeverityLevel;
  hitCount: number;
  affectedDevices: string[];
  blocked: boolean;
}
