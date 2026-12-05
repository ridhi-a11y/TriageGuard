import type { ContainmentLevel, Device, SafetyTier } from '@/types/device';
import type { RiskBreakdown, SeverityLevel } from '@/types/incident';
import { APP_CONFIG, SAFETY_TIER_CONFIG } from './constants';

export function getTierMultiplier(tier: SafetyTier): number {
  return SAFETY_TIER_CONFIG[tier].multiplier;
}

export function calculateEventRiskScore(
  severity: number,
  confidence: number,
  tier: SafetyTier,
): number {
  const multiplier = getTierMultiplier(tier);
  return Math.round(severity * confidence * multiplier * 10) / 10;
}

export function applyTimeDecay(currentScore: number, minutesElapsed: number, halfLifeMinutes = 30): number {
  if (minutesElapsed <= 0) return currentScore;
  const decayed = currentScore * Math.pow(0.5, minutesElapsed / halfLifeMinutes);
  return Math.round(decayed * 10) / 10;
}

export function buildRiskBreakdown(
  severity: number,
  confidence: number,
  tier: SafetyTier,
  priorAccumulated = 0,
  decayApplied = 0,
): RiskBreakdown {
  const tierMultiplier = getTierMultiplier(tier);
  const singleEventScore = calculateEventRiskScore(severity, confidence, tier);
  const accumulatedScore = Math.min(
    APP_CONFIG.maxRiskScore,
    Math.round((Math.max(0, priorAccumulated - decayApplied) + singleEventScore) * 10) / 10,
  );
  return {
    severity,
    confidence,
    tierMultiplier,
    singleEventScore,
    accumulatedScore,
    decayApplied,
    threshold: APP_CONFIG.incidentThreshold,
  };
}

export function scoreToSeverity(score: number): SeverityLevel {
  if (score >= 105) return 'critical';
  if (score >= 80) return 'high';
  if (score >= 45) return 'medium';
  return 'low';
}

export function evaluateContainmentSafety(
  device: Device,
  level: ContainmentLevel,
  controls: {
    patientCriticalProtection: boolean;
    inUseDeviceLock: boolean;
    fullIsolationApproval: boolean;
    circuitBreakerTripped: boolean;
  },
  overrideApproval = false,
): {
  allowed: boolean;
  requiresApproval: boolean;
  reason: string;
} {
  if (controls.circuitBreakerTripped && !overrideApproval) {
    return {
      allowed: false,
      requiresApproval: true,
      reason: 'Circuit Breaker is active: automated containment paused after 3 actions within 10 minutes.',
    };
  }

  if (level === 'L5') {
    if (device.safetyTier === 3 && device.inUse && controls.inUseDeviceLock) {
      return {
        allowed: false,
        requiresApproval: true,
        reason:
          'Action blocked: Full isolation is not permitted while a Tier 3 patient-critical device is actively in clinical use.',
      };
    }
    if (controls.fullIsolationApproval && !overrideApproval) {
      return {
        allowed: false,
        requiresApproval: true,
        reason:
          'Full isolation (L5) requires explicit human analyst authorization before disconnecting network access.',
      };
    }
  }

  if (level === 'L4' && device.safetyTier === 3 && controls.patientCriticalProtection && !overrideApproval) {
    if (device.inUse && controls.inUseDeviceLock) {
      return {
        allowed: false,
        requiresApproval: true,
        reason:
          'Action blocked: Quarantine VLAN (L4) restricted on Tier 3 device during active clinical procedure. Use L2/L3 instead.',
      };
    }
    return {
      allowed: false,
      requiresApproval: true,
      reason: 'Quarantine VLAN (L4) on a Tier 3 patient-critical device requires explicit analyst approval.',
    };
  }

  if (level === 'L3' && device.safetyTier === 3 && device.inUse && !overrideApproval) {
    return {
      allowed: true,
      requiresApproval: true,
      reason: 'Permitted with confirmation: Allowlist mode preserves clinical EHR/PACS traffic.',
    };
  }

  return {
    allowed: true,
    requiresApproval: false,
    reason: `Permitted under Tier ${device.safetyTier} safety policy: non-disruptive to clinical care.`,
  };
}
