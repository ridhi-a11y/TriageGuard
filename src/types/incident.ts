import type { ContainmentLevel, SafetyTier } from './device';

export type IncidentStatus = 'open' | 'investigating' | 'contained' | 'resolved';

export type SeverityLevel = 'low' | 'medium' | 'high' | 'critical';

export type IncidentApprovalState = 'pending' | 'approved' | 'rejected' | 'auto_executed';

export interface RiskBreakdown {
  severity: number;
  confidence: number;
  tierMultiplier: number;
  singleEventScore: number;
  accumulatedScore: number;
  decayApplied: number;
  threshold: number;
}

export interface Incident {
  id: string;
  deviceId: string;
  deviceName: string;
  deviceType: string;
  safetyTier: SafetyTier;
  inUse: boolean;
  detectionType: string;
  triggeredRule: string;
  summary: string;
  evidence: string[];
  riskScore: number;
  riskBreakdown: RiskBreakdown;
  severity: SeverityLevel;
  status: IncidentStatus;
  approvalState: IncidentApprovalState;
  recommendedLevel: ContainmentLevel;
  recommendedPlaybookId: string;
  recommendedPlaybookName: string;
  recommendationReason: string;
  safetyRestrictions: string[];
  assignedAnalyst: string;
  createdAt: string;
  updatedAt: string;
  relatedEventIds: string[];
  isSimulated?: boolean;
}
