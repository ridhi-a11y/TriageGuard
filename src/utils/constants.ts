import type { ContainmentLevel, SafetyTier } from '@/types/device';
import type { PlaybookLevelSpec } from '@/types/playbook';

export const APP_CONFIG = {
  brandName: 'TriageGuard',
  brandSubtitle: 'IoT SECURITY OPERATIONS',
  defaultHospital: 'CityCare Hospital',
  hospitals: ['CityCare Hospital', 'CityCare Trauma & ICU Wing', 'Metro Regional Medical Center'],
  analyst: {
    name: 'Ridhi Gupta',
    role: 'SOC Analyst',
    initials: 'RG',
    email: 'ridhi.gupta@citycare-soc.org',
  },
  incidentThreshold: 100,
  maxRiskScore: 150,
  circuitBreakerThreshold: 3,
  circuitBreakerWindowMinutes: 10,
} as const;

export const SAFETY_TIER_CONFIG: Record<
  SafetyTier,
  {
    label: string;
    shortLabel: string;
    multiplier: number;
    description: string;
    autoContainmentMax: ContainmentLevel;
    requiresApprovalFrom: ContainmentLevel;
  }
> = {
  1: {
    label: 'Tier 1 – Low Criticality',
    shortLabel: 'Tier 1 (Low)',
    multiplier: 0.9,
    description: 'Non-clinical endpoints (printers, kiosks, hallway cameras). Automated containment up to L4 permitted.',
    autoContainmentMax: 'L4',
    requiresApprovalFrom: 'L5',
  },
  2: {
    label: 'Tier 2 – Moderate Criticality',
    shortLabel: 'Tier 2 (Moderate)',
    multiplier: 1.1,
    description: 'Diagnostic and pharmacy support systems. Automated containment up to L3; L4–L5 require analyst approval.',
    autoContainmentMax: 'L3',
    requiresApprovalFrom: 'L4',
  },
  3: {
    label: 'Tier 3 – Patient-Critical',
    shortLabel: 'Tier 3 (Patient-Critical)',
    multiplier: 1.2,
    description: 'Life-supporting & active care devices (MRIs, infusion pumps, ventilators, ICU monitors). Never auto-disconnected.',
    autoContainmentMax: 'L2',
    requiresApprovalFrom: 'L3',
  },
};

export const CONTAINMENT_LADDER: PlaybookLevelSpec[] = [
  {
    level: 'L0',
    stageNumber: 1,
    name: 'Observe and Tag',
    shortDescription: 'Flag device telemetry and elevate passive inspection depth.',
    fullDescription:
      'Attaches a high-priority telemetry watch tag on passive sensors without modifying switch ACLs, bandwidth, or routing.',
    impactRisk: 'low',
    approvalPolicy: 'Automatic (All Tiers)',
    reversible: true,
    rollbackDescription: 'Removes high-priority sensor watch tag and restores standard polling.',
    disruptiveToClinicalUse: false,
  },
  {
    level: 'L1',
    stageNumber: 2,
    name: 'Rate Limit',
    shortDescription: 'Throttle abnormal burst traffic to 500 Kbps while keeping clinical ports open.',
    fullDescription:
      'Applies non-clinical traffic shaping on the simulated switch port, capping outbound bursts while prioritizing HL7/DICOM traffic.',
    impactRisk: 'low',
    approvalPolicy: 'Automatic (All Tiers)',
    reversible: true,
    rollbackDescription: 'Removes ingress/egress rate-limit policy and restores full link bandwidth.',
    disruptiveToClinicalUse: false,
  },
  {
    level: 'L2',
    stageNumber: 3,
    name: 'Block Malicious Destinations',
    shortDescription: 'Drop traffic to flagged external C2/malicious IPs at the network layer.',
    fullDescription:
      'Inserts a targeted destination ACL drop rule for verified suspicious external IPs while keeping all hospital clinical traffic untouched.',
    impactRisk: 'moderate',
    approvalPolicy: 'Auto for Tier 1–3 (Non-disruptive)',
    reversible: true,
    rollbackDescription: 'Deletes the targeted destination ACL drop rule and restores standard outbound routing.',
    disruptiveToClinicalUse: false,
  },
  {
    level: 'L3',
    stageNumber: 4,
    name: 'Allowlist Only',
    shortDescription: 'Restrict device communication strictly to approved hospital endpoints.',
    fullDescription:
      'Enforces a strict egress/ingress allowlist permitting only PACS, EHR, and clinical gateway servers.',
    impactRisk: 'moderate',
    approvalPolicy: 'Approval required for Tier 3',
    reversible: true,
    rollbackDescription: 'Reverts port ACL from explicit allowlist mode back to standard clinical VLAN policy.',
    disruptiveToClinicalUse: false,
  },
  {
    level: 'L4',
    stageNumber: 5,
    name: 'Quarantine VLAN',
    shortDescription: 'Move endpoint into isolated remediation VLAN with clinical telemetry bridge.',
    fullDescription:
      'Reassigns switch port to Remediation VLAN-99. Blocks lateral east-west hospital traffic while preserving monitored clinical gateway access.',
    impactRisk: 'high',
    approvalPolicy: 'Approval required (Tier 2–3)',
    reversible: true,
    rollbackDescription: 'Restores device switch port to its original clinical VLAN assignment.',
    disruptiveToClinicalUse: true,
  },
  {
    level: 'L5',
    stageNumber: 6,
    name: 'Full Isolation',
    shortDescription: 'Disconnect all network interfaces. Requires human authorization & idle state.',
    fullDescription:
      'Administratively shuts down the network port. Blocked automatically if device is Tier 3 Patient-Critical or currently In-Use.',
    impactRisk: 'critical',
    approvalPolicy: 'Mandatory Analyst Approval',
    reversible: true,
    rollbackDescription: 'Re-enables administrative port state and restores original VLAN and ACL profile.',
    disruptiveToClinicalUse: true,
  },
];

export type AttackScenarioId =
  | 'brute_force'
  | 'suspicious_outbound'
  | 'abnormal_traffic'
  | 'multi_device_anomaly'
  | 'false_positive';

export interface AttackScenarioDef {
  id: AttackScenarioId;
  title: string;
  subtitle: string;
  targetDeviceName: string;
  expectedOutcome: string;
  severityLabel: 'critical' | 'high' | 'medium' | 'low';
}

export const ATTACK_SCENARIOS: AttackScenarioDef[] = [
  {
    id: 'brute_force',
    title: 'Brute Force Attack',
    subtitle: 'Rapid SSH/management login attempts targeting MRI-01.',
    targetDeviceName: 'MRI-01',
    expectedOutcome: 'Triggers rule detection, crosses 100-pt threshold, recommends L2/L3 while keeping active scan safe.',
    severityLabel: 'critical',
  },
  {
    id: 'suspicious_outbound',
    title: 'Suspicious Outbound Communication',
    subtitle: 'Infusion Pump Pump-04 beaconing to external C2 IP 185.220.101.44.',
    targetDeviceName: 'Pump-04',
    expectedOutcome: 'Creates Critical incident; recommends L2 Block Malicious Destinations without interrupting infusion.',
    severityLabel: 'critical',
  },
  {
    id: 'abnormal_traffic',
    title: 'Abnormal Network Traffic (CUSUM)',
    subtitle: 'Sustained traffic drift on Monitor-02 exceeding CUSUM threshold.',
    targetDeviceName: 'Monitor-02',
    expectedOutcome: 'CUSUM drift crosses threshold; creates incident and recommends L1 Rate Limit.',
    severityLabel: 'high',
  },
  {
    id: 'multi_device_anomaly',
    title: 'Multiple Device Anomalies (Circuit Breaker)',
    subtitle: 'Coordinated spike across 3 devices triggering automated containments.',
    targetDeviceName: 'Lab-03, Pump-02, Printer-07',
    expectedOutcome: 'Demonstrates Circuit Breaker pausing further automation after 3 containments within 10 minutes.',
    severityLabel: 'critical',
  },
  {
    id: 'false_positive',
    title: 'False Positive Scenario (DICOM Burst)',
    subtitle: 'Legitimate post-scan MRI imaging upload burst on MRI-01.',
    targetDeviceName: 'MRI-01',
    expectedOutcome: 'Detected as benign clinical burst; In-Use Lock prevents disruptive containment and logs verification.',
    severityLabel: 'low',
  },
];
