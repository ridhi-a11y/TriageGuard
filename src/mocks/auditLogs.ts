import type {
  AuditLogRecord,
  CircuitBreakerState,
  SafetyControl,
  SafetyEvent,
} from '@/types/playbook';
import { computeAuditHash } from '@/utils/hashChain';

const now = Date.now();
const minsAgo = (m: number) => new Date(now - m * 60_000).toISOString();

const GENESIS_HASH = '0000000000000000000000000000000000000000000000000000000000000000';

export async function createInitialAuditLogs(): Promise<AuditLogRecord[]> {
  const seeds: Array<Omit<AuditLogRecord, 'previousHash' | 'hash' | 'integrityStatus'>> = [
    {
      id: 'ACT-1041',
      timestamp: minsAgo(28),
      deviceId: 'DEV-MON-02',
      deviceName: 'Monitor-02',
      incidentId: 'INC-2026-082',
      action: 'L0 Observe and Tag',
      level: 'L0',
      previousState: {
        vlan: 'VLAN-10-Clinical',
        bandwidthLimitKbps: null,
        blockedIps: [],
        allowlistOnly: false,
        allowedIps: ['10.24.0.10', '10.24.0.15'],
        isolated: false,
        tagged: false,
        activeContainment: null,
      },
      newState: {
        vlan: 'VLAN-10-Clinical',
        bandwidthLimitKbps: null,
        blockedIps: [],
        allowlistOnly: false,
        allowedIps: ['10.24.0.10', '10.24.0.15'],
        isolated: false,
        tagged: true,
        activeContainment: 'L0',
      },
      performedBy: 'TriageGuard Automation',
      actorType: 'automation',
      status: 'success',
      reason: 'CUSUM rate anomaly exceeded threshold (18.4 > 12.0).',
      reversible: true,
      isSimulated: true,
    },
    {
      id: 'ACT-1042',
      timestamp: minsAgo(19),
      deviceId: 'DEV-PUMP-04',
      deviceName: 'Pump-04',
      incidentId: 'INC-2026-083',
      action: 'L1 Rate Limit (500 Kbps)',
      level: 'L1',
      previousState: {
        vlan: 'VLAN-10-Clinical',
        bandwidthLimitKbps: null,
        blockedIps: [],
        allowlistOnly: false,
        allowedIps: ['10.24.0.10', '10.24.0.15'],
        isolated: false,
        tagged: false,
        activeContainment: null,
      },
      newState: {
        vlan: 'VLAN-10-Clinical',
        bandwidthLimitKbps: 500,
        blockedIps: [],
        allowlistOnly: false,
        allowedIps: ['10.24.0.10', '10.24.0.15'],
        isolated: false,
        tagged: true,
        activeContainment: 'L1',
      },
      performedBy: 'Ridhi Gupta',
      actorType: 'analyst',
      status: 'success',
      reason: 'Applied L1 rate limit on Pump-04 due to C2 beacon bursts while keeping infusion active.',
      reversible: true,
      isSimulated: true,
    },
    {
      id: 'ACT-1043',
      timestamp: minsAgo(12),
      deviceId: 'DEV-MRI-01',
      deviceName: 'MRI-01',
      incidentId: 'INC-2026-084',
      action: 'L2 Block Malicious Destinations',
      level: 'L2',
      previousState: {
        vlan: 'VLAN-20-Imaging',
        bandwidthLimitKbps: null,
        blockedIps: [],
        allowlistOnly: false,
        allowedIps: ['10.24.0.10', '10.24.0.15'],
        isolated: false,
        tagged: true,
        activeContainment: 'L0',
      },
      newState: {
        vlan: 'VLAN-20-Imaging',
        bandwidthLimitKbps: null,
        blockedIps: ['185.220.101.44'],
        allowlistOnly: false,
        allowedIps: ['10.24.0.10', '10.24.0.15'],
        isolated: false,
        tagged: true,
        activeContainment: 'L2',
      },
      performedBy: 'TriageGuard Automation',
      actorType: 'automation',
      status: 'success',
      reason: 'Blocked flagged C2 IP 185.220.101.44 without interrupting active cardiac MRI scan.',
      reversible: true,
      isSimulated: true,
    },
    {
      id: 'ACT-1044',
      timestamp: minsAgo(6),
      deviceId: 'DEV-MRI-01',
      deviceName: 'MRI-01',
      incidentId: 'INC-2026-084',
      action: 'L5 Full Isolation (Safety Blocked)',
      level: 'L5',
      previousState: {
        vlan: 'VLAN-20-Imaging',
        bandwidthLimitKbps: null,
        blockedIps: ['185.220.101.44'],
        allowlistOnly: false,
        allowedIps: ['10.24.0.10', '10.24.0.15'],
        isolated: false,
        tagged: true,
        activeContainment: 'L2',
      },
      newState: {
        vlan: 'VLAN-20-Imaging',
        bandwidthLimitKbps: null,
        blockedIps: ['185.220.101.44'],
        allowlistOnly: false,
        allowedIps: ['10.24.0.10', '10.24.0.15'],
        isolated: false,
        tagged: true,
        activeContainment: 'L2',
      },
      performedBy: 'Safety Gatekeeper',
      actorType: 'system',
      status: 'blocked',
      reason: 'Action blocked: MRI-01 is Tier 3 Patient-Critical and currently In-Use for active procedure.',
      reversible: false,
      isSimulated: true,
    },
  ];

  const chained: AuditLogRecord[] = [];
  let prevHash = GENESIS_HASH;

  for (const seed of seeds) {
    const base = {
      ...seed,
      previousHash: prevHash,
    };
    const hash = await computeAuditHash(base);
    chained.push({
      ...base,
      hash,
      integrityStatus: 'unverified',
    });
    prevHash = hash;
  }

  return chained;
}

export function createInitialSafetyControls(): SafetyControl[] {
  return [
    {
      id: 'patient-critical-protection',
      name: 'Patient-Critical Device Protection',
      description: 'Prevents disruptive L4/L5 automation on Tier 3 life-supporting medical assets.',
      enabled: true,
      policyLabel: 'Tier 3 Policy Active',
      statusText: 'ENABLED',
    },
    {
      id: 'in-use-device-lock',
      name: 'In-Use Device Lock',
      description: 'Blocks port disconnection whenever passive DICOM/HL7 telemetry indicates active patient care.',
      enabled: true,
      policyLabel: 'Clinical Session Lock',
      statusText: 'ENABLED',
    },
    {
      id: 'automatic-escalation',
      name: 'Automatic Escalation',
      description: 'Steps containment from L0 to L2 only when risk persists and safety gates pass.',
      enabled: true,
      policyLabel: 'Least-Disruptive Ladder',
      statusText: 'ENABLED',
    },
    {
      id: 'full-isolation-approval',
      name: 'Full Isolation Approval',
      description: 'Requires explicit human analyst confirmation before any L5 full network disconnect.',
      enabled: true,
      policyLabel: 'Human-in-the-Loop',
      statusText: 'REQUIRED',
    },
    {
      id: 'circuit-breaker',
      name: 'Circuit Breaker',
      description: 'Pauses automated containment if 3 or more actions execute within a 10-minute window.',
      enabled: true,
      policyLabel: '3 actions / 10 min',
      statusText: 'ARMED',
    },
  ];
}

export function createInitialSafetyEvents(): SafetyEvent[] {
  return [
    {
      id: 'SAF-204',
      timestamp: minsAgo(6),
      deviceId: 'DEV-MRI-01',
      deviceName: 'MRI-01',
      tier: 3,
      controlTriggered: 'In-Use Device Lock',
      attemptedAction: 'L5 Full Isolation',
      outcome: 'blocked',
      message: 'In-use device lock prevented isolation on MRI-01 (Active Cardiac Procedure).',
    },
    {
      id: 'SAF-203',
      timestamp: minsAgo(12),
      deviceId: 'DEV-MRI-01',
      deviceName: 'MRI-01',
      tier: 3,
      controlTriggered: 'Patient-Critical Device Protection',
      attemptedAction: 'L2 Block Malicious Destinations',
      outcome: 'verified',
      message: 'Tier 3 safety check passed: L2 ACL block applied without disrupting DICOM clinical session.',
    },
    {
      id: 'SAF-202',
      timestamp: minsAgo(19),
      deviceId: 'DEV-PUMP-04',
      deviceName: 'Pump-04',
      tier: 3,
      controlTriggered: 'In-Use Device Lock',
      attemptedAction: 'L1 Rate Limit',
      outcome: 'verified',
      message: 'Rate limit permitted under Tier 3 policy while preserving ICU vasopressor telemetry.',
    },
    {
      id: 'SAF-201',
      timestamp: minsAgo(45),
      deviceId: 'DEV-PRT-07',
      deviceName: 'Printer-07',
      tier: 1,
      controlTriggered: 'Tier 1 Automation Policy',
      attemptedAction: 'L4 Quarantine VLAN',
      outcome: 'approved',
      message: 'Non-clinical Tier 1 device moved to Quarantine VLAN-99 automatically.',
    },
  ];
}

export function createInitialCircuitBreaker(): CircuitBreakerState {
  return {
    status: 'armed',
    containmentCountInWindow: 1,
    threshold: 3,
    windowMinutes: 10,
    lastActivation: null,
    recentContainmentTimestamps: [minsAgo(6)],
    pauseReason: null,
  };
}
