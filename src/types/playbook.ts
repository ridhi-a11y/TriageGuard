import type { ContainmentLevel, DeviceNetworkState, SafetyTier } from './device';

export interface PlaybookLevelSpec {
  level: ContainmentLevel;
  stageNumber: number;
  name: string;
  shortDescription: string;
  fullDescription: string;
  impactRisk: 'low' | 'moderate' | 'high' | 'critical';
  approvalPolicy: string;
  reversible: boolean;
  rollbackDescription: string;
  disruptiveToClinicalUse: boolean;
}

export interface PlaybookExecutionRequest {
  deviceId: string;
  incidentId?: string;
  level: ContainmentLevel;
  reason: string;
  targetIp?: string;
  performedBy: string;
  overrideApproval?: boolean;
}

export interface PlaybookExecutionResult {
  success: boolean;
  blockedBySafety: boolean;
  simulated: boolean;
  message: string;
  auditRecordId?: string;
  previousState: DeviceNetworkState;
  newState: DeviceNetworkState;
}

export type AuditIntegrityStatus = 'verified' | 'unverified' | 'tampered';

export interface AuditLogRecord {
  id: string;
  timestamp: string;
  deviceId: string;
  deviceName: string;
  incidentId?: string;
  action: string;
  level?: ContainmentLevel;
  previousState: DeviceNetworkState;
  newState: DeviceNetworkState;
  performedBy: string;
  actorType: 'automation' | 'analyst' | 'system';
  status: 'success' | 'blocked' | 'reversed';
  reason: string;
  previousHash: string;
  hash: string;
  integrityStatus: AuditIntegrityStatus;
  reversible: boolean;
  rolledBackByActionId?: string;
  rollbackOfActionId?: string;
  isSimulated: boolean;
}

export interface SafetyControl {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  policyLabel: string;
  statusText: string;
}

export interface SafetyEvent {
  id: string;
  timestamp: string;
  deviceId: string;
  deviceName: string;
  tier: SafetyTier;
  controlTriggered: string;
  attemptedAction: string;
  outcome: 'blocked' | 'paused' | 'verified' | 'approved';
  message: string;
}

export interface CircuitBreakerState {
  status: 'armed' | 'tripped';
  containmentCountInWindow: number;
  threshold: number;
  windowMinutes: number;
  lastActivation: string | null;
  recentContainmentTimestamps: string[];
  pauseReason: string | null;
}
