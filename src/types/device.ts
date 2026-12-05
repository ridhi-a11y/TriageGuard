export type SafetyTier = 1 | 2 | 3;

export type DeviceStatus = 'online' | 'under_review' | 'contained' | 'isolated' | 'offline';

export type DeviceType =
  | 'MRI Scanner'
  | 'Infusion Pump'
  | 'Patient Monitor'
  | 'Ventilator'
  | 'CT Scanner'
  | 'Lab Analyzer'
  | 'Smart Camera'
  | 'Hospital Printer';

export type ContainmentLevel = 'L0' | 'L1' | 'L2' | 'L3' | 'L4' | 'L5';

export interface DeviceNetworkState {
  vlan: string;
  bandwidthLimitKbps: number | null;
  blockedIps: string[];
  allowlistOnly: boolean;
  allowedIps: string[];
  isolated: boolean;
  tagged: boolean;
  activeContainment: ContainmentLevel | null;
}

export interface Device {
  id: string;
  name: string;
  type: DeviceType;
  ipAddress: string;
  macAddress: string;
  firmware: string;
  department: string;
  owner: string;
  safetyTier: SafetyTier;
  tierMultiplier: number;
  riskScore: number;
  status: DeviceStatus;
  inUse: boolean;
  usageContext: string;
  lastSeen: string;
  bytesInPerMin: number;
  bytesOutPerMin: number;
  baselineReqPerMin: number;
  currentReqPerMin: number;
  networkState: DeviceNetworkState;
}
