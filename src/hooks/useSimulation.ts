import { useCallback } from 'react';
import { DATA_MODE } from '@/services/api';
import { playbookService } from '@/services/playbookService';
import { useDashboardStore } from '@/store/dashboardStore';
import { useDeviceStore } from '@/store/deviceStore';
import { useIncidentStore } from '@/store/incidentStore';
import { useSystemStore } from '@/store/systemStore';
import type { ContainmentLevel, DeviceNetworkState, DeviceStatus } from '@/types/device';
import type { TelemetryEvent } from '@/types/event';
import type { Incident } from '@/types/incident';
import type { PlaybookExecutionRequest, PlaybookExecutionResult } from '@/types/playbook';
import { APP_CONFIG, type AttackScenarioId, CONTAINMENT_LADDER } from '@/utils/constants';
import { buildRiskBreakdown, evaluateContainmentSafety, scoreToSeverity } from '@/utils/riskCalculator';

function computeNextNetworkState(
  prev: DeviceNetworkState,
  level: ContainmentLevel,
  targetIp?: string,
): { nextState: DeviceNetworkState; nextStatus: DeviceStatus } {
  const next: DeviceNetworkState = {
    ...prev,
    blockedIps: [...prev.blockedIps],
    allowedIps: [...prev.allowedIps],
    activeContainment: level,
  };

  switch (level) {
    case 'L0':
      next.tagged = true;
      return { nextState: next, nextStatus: 'under_review' };
    case 'L1':
      next.tagged = true;
      next.bandwidthLimitKbps = 500;
      return { nextState: next, nextStatus: 'contained' };
    case 'L2': {
      next.tagged = true;
      const ipToBlock = targetIp ?? '185.220.101.44';
      if (!next.blockedIps.includes(ipToBlock)) {
        next.blockedIps.push(ipToBlock);
      }
      return { nextState: next, nextStatus: 'contained' };
    }
    case 'L3':
      next.tagged = true;
      next.allowlistOnly = true;
      return { nextState: next, nextStatus: 'contained' };
    case 'L4':
      next.tagged = true;
      next.vlan = 'VLAN-99-Quarantine';
      next.allowlistOnly = true;
      return { nextState: next, nextStatus: 'contained' };
    case 'L5':
      next.tagged = true;
      next.isolated = true;
      next.vlan = 'ISOLATED-DROP';
      return { nextState: next, nextStatus: 'isolated' };
  }
}

export function useSimulation() {
  const devices = useDeviceStore((s) => s.devices);
  const updateDevice = useDeviceStore((s) => s.updateDevice);
  const applyNetworkState = useDeviceStore((s) => s.applyNetworkState);
  const resetDevices = useDeviceStore((s) => s.resetDevices);

  const incidents = useIncidentStore((s) => s.incidents);
  const upsertIncident = useIncidentStore((s) => s.upsertIncident);
  const updateIncidentStatus = useIncidentStore((s) => s.updateIncidentStatus);
  const resetIncidents = useIncidentStore((s) => s.resetIncidents);

  const prependEvent = useDashboardStore((s) => s.prependEvent);
  const appendCusumPoint = useDashboardStore((s) => s.appendCusumPoint);
  const addActivity = useDashboardStore((s) => s.addActivity);
  const markDestinationBlocked = useDashboardStore((s) => s.markDestinationBlocked);
  const addSuspiciousDestination = useDashboardStore((s) => s.addSuspiciousDestination);
  const setActiveScenario = useDashboardStore((s) => s.setActiveScenario);
  const bumpTrafficPoint = useDashboardStore((s) => s.bumpTrafficPoint);
  const resetDashboardFeeds = useDashboardStore((s) => s.resetDashboardFeeds);

  const environmentMode = useSystemStore((s) => s.environmentMode);
  const safetyControls = useSystemStore((s) => s.safetyControls);
  const circuitBreaker = useSystemStore((s) => s.circuitBreaker);
  const auditLogs = useSystemStore((s) => s.auditLogs);
  const appendAuditRecord = useSystemStore((s) => s.appendAuditRecord);
  const markAuditReversed = useSystemStore((s) => s.markAuditReversed);
  const recordContainmentForBreaker = useSystemStore((s) => s.recordContainmentForBreaker);
  const addSafetyEvent = useSystemStore((s) => s.addSafetyEvent);
  const resetSafetyAndAudit = useSystemStore((s) => s.resetSafetyAndAudit);
  const addToast = useSystemStore((s) => s.addToast);

  const executeContainment = useCallback(
    async (req: PlaybookExecutionRequest): Promise<PlaybookExecutionResult> => {
      if (DATA_MODE === 'api') {
        const result = await playbookService.executePlaybook(req);
        if (result.success) {
          applyNetworkState(req.deviceId, result.newState);
        }
        return result;
      }

      const device = devices.find((d) => d.id === req.deviceId);
      if (!device) {
        throw new Error(`Device ${req.deviceId} not found.`);
      }

      const controlMap = {
        patientCriticalProtection:
          safetyControls.find((c) => c.id === 'patient-critical-protection')?.enabled ?? true,
        inUseDeviceLock:
          safetyControls.find((c) => c.id === 'in-use-device-lock')?.enabled ?? true,
        fullIsolationApproval:
          safetyControls.find((c) => c.id === 'full-isolation-approval')?.enabled ?? true,
        circuitBreakerTripped: circuitBreaker.status === 'tripped',
      };

      const safety = evaluateContainmentSafety(device, req.level, controlMap, req.overrideApproval);
      const spec = CONTAINMENT_LADDER.find((l) => l.level === req.level)!;
      const nowIso = new Date().toISOString();
      const actionId = `ACT-${Math.floor(1050 + Math.random() * 8900)}`;

      if (!safety.allowed) {
        await appendAuditRecord({
          id: actionId,
          timestamp: nowIso,
          deviceId: device.id,
          deviceName: device.name,
          incidentId: req.incidentId,
          action: `${req.level} ${spec.name} (Blocked)`,
          level: req.level,
          previousState: device.networkState,
          newState: device.networkState,
          performedBy: 'Safety Gatekeeper',
          actorType: 'system',
          status: 'blocked',
          reason: safety.reason,
          reversible: false,
          isSimulated: true,
        });

        addSafetyEvent({
          id: `SAF-${Math.floor(300 + Math.random() * 699)}`,
          timestamp: nowIso,
          deviceId: device.id,
          deviceName: device.name,
          tier: device.safetyTier,
          controlTriggered: device.inUse ? 'In-Use Device Lock' : 'Safety Policy Gate',
          attemptedAction: `${req.level} ${spec.name}`,
          outcome: 'blocked',
          message: safety.reason,
        });

        addActivity({
          id: `FEED-${Date.now()}`,
          timestamp: nowIso,
          description: `${req.level} ${spec.name} blocked by safety policy`,
          deviceName: device.name,
          badgeText: 'Blocked',
          badgeTone: 'red',
        });

        addToast({
          title: 'Action Blocked by Safety Gate',
          message: safety.reason,
          variant: 'warning',
          simulated: true,
        });

        return {
          success: false,
          blockedBySafety: true,
          simulated: true,
          message: safety.reason,
          previousState: device.networkState,
          newState: device.networkState,
        };
      }

      // Shadow Mode recommends without modifying simulated network enforcement
      if (environmentMode === 'shadow') {
        const audit = await appendAuditRecord({
          id: actionId,
          timestamp: nowIso,
          deviceId: device.id,
          deviceName: device.name,
          incidentId: req.incidentId,
          action: `[Shadow Recommendation] ${req.level} ${spec.name}`,
          level: req.level,
          previousState: device.networkState,
          newState: device.networkState,
          performedBy: req.performedBy,
          actorType: 'analyst',
          status: 'success',
          reason: `Shadow Mode: Logged recommendation only — no network restriction applied. (${req.reason})`,
          reversible: false,
          isSimulated: true,
        });

        addActivity({
          id: `FEED-${Date.now()}`,
          timestamp: nowIso,
          description: `Shadow Mode recommended ${req.level} ${spec.name}`,
          deviceName: device.name,
          badgeText: 'Info',
          badgeTone: 'blue',
        });

        addToast({
          title: 'Shadow Mode Recommendation Logged',
          message: `${req.level} ${spec.name} recorded for ${device.name} without enforcing.`,
          variant: 'info',
          simulated: true,
        });

        return {
          success: true,
          blockedBySafety: false,
          simulated: true,
          message: 'Shadow Mode active: recommendation logged without modifying network state.',
          auditRecordId: audit.id,
          previousState: device.networkState,
          newState: device.networkState,
        };
      }

      const { nextState, nextStatus } = computeNextNetworkState(
        device.networkState,
        req.level,
        req.targetIp,
      );

      applyNetworkState(device.id, nextState, nextStatus);

      if (req.level === 'L2') {
        markDestinationBlocked(req.targetIp ?? '185.220.101.44', true);
      }

      if (req.incidentId) {
        updateIncidentStatus(
          req.incidentId,
          req.level === 'L0' ? 'investigating' : 'contained',
          req.performedBy.includes('Automation') ? 'auto_executed' : 'approved',
        );
      }

      const audit = await appendAuditRecord({
        id: actionId,
        timestamp: nowIso,
        deviceId: device.id,
        deviceName: device.name,
        incidentId: req.incidentId,
        action: `${req.level} ${spec.name}`,
        level: req.level,
        previousState: device.networkState,
        newState: nextState,
        performedBy: req.performedBy,
        actorType: req.performedBy.includes('Automation') ? 'automation' : 'analyst',
        status: 'success',
        reason: req.reason,
        reversible: spec.reversible,
        isSimulated: true,
      });

      const breakerTripped = recordContainmentForBreaker(nowIso);
      if (breakerTripped) {
        addSafetyEvent({
          id: `SAF-${Math.floor(300 + Math.random() * 699)}`,
          timestamp: nowIso,
          deviceId: device.id,
          deviceName: device.name,
          tier: device.safetyTier,
          controlTriggered: 'Circuit Breaker',
          attemptedAction: `${req.level} ${spec.name}`,
          outcome: 'paused',
          message: `Circuit Breaker tripped: ${APP_CONFIG.circuitBreakerThreshold} containments within ${APP_CONFIG.circuitBreakerWindowMinutes}m. Automated containment paused.`,
        });
        addToast({
          title: 'Circuit Breaker Activated',
          message: 'Automated containment paused after 3 containments within 10 minutes.',
          variant: 'error',
          simulated: true,
        });
      }

      addActivity({
        id: `FEED-${Date.now()}`,
        timestamp: nowIso,
        description: `${req.level} ${spec.name} (Simulated)`,
        deviceName: device.name,
        badgeText: 'Simulated',
        badgeTone: 'amber',
      });

      addToast({
        title: `Simulated ${req.level} Executed`,
        message: `${spec.name} applied to ${device.name}. Reversible via Undo.`,
        variant: 'success',
        simulated: true,
      });

      return {
        success: true,
        blockedBySafety: false,
        simulated: true,
        message: `Simulated containment ${req.level} (${spec.name}) applied to ${device.name}.`,
        auditRecordId: audit.id,
        previousState: device.networkState,
        newState: nextState,
      };
    },
    [
      addActivity,
      addSafetyEvent,
      addToast,
      appendAuditRecord,
      applyNetworkState,
      circuitBreaker.status,
      devices,
      environmentMode,
      markDestinationBlocked,
      recordContainmentForBreaker,
      safetyControls,
      updateIncidentStatus,
    ],
  );

  const rollbackAuditRecord = useCallback(
    async (auditRecordId: string): Promise<PlaybookExecutionResult> => {
      if (DATA_MODE === 'api') {
        const res = await playbookService.rollbackAction(auditRecordId, APP_CONFIG.analyst.name);
        return res;
      }

      const target = auditLogs.find((l) => l.id === auditRecordId);
      if (!target) {
        throw new Error(`Audit record ${auditRecordId} not found.`);
      }
      const device = devices.find((d) => d.id === target.deviceId);
      if (!device) {
        throw new Error(`Device ${target.deviceId} not found.`);
      }

      const nowIso = new Date().toISOString();
      const rollbackId = `ACT-${Math.floor(1050 + Math.random() * 8900)}`;
      const restoredState = target.previousState;
      const nextStatus: DeviceStatus = restoredState.isolated
        ? 'isolated'
        : restoredState.activeContainment && restoredState.activeContainment !== 'L0'
          ? 'contained'
          : 'online';

      const currentStateBeforeRollback = device.networkState;
      applyNetworkState(device.id, restoredState, nextStatus);

      // Re-open any blocked destination if L2 was rolled back
      for (const ip of currentStateBeforeRollback.blockedIps) {
        if (!restoredState.blockedIps.includes(ip)) {
          markDestinationBlocked(ip, false);
        }
      }

      if (target.incidentId) {
        updateIncidentStatus(target.incidentId, 'investigating', 'pending');
      }

      markAuditReversed(target.id, rollbackId);
      await appendAuditRecord({
        id: rollbackId,
        timestamp: nowIso,
        deviceId: device.id,
        deviceName: device.name,
        incidentId: target.incidentId,
        action: `Rollback of ${target.action}`,
        level: restoredState.activeContainment ?? undefined,
        previousState: currentStateBeforeRollback,
        newState: restoredState,
        performedBy: APP_CONFIG.analyst.name,
        actorType: 'analyst',
        status: 'reversed',
        reason: `Analyst reversed ${target.id} (${target.action}) restoring previous network state.`,
        reversible: false,
        rollbackOfActionId: target.id,
        isSimulated: true,
      });

      addActivity({
        id: `FEED-${Date.now()}`,
        timestamp: nowIso,
        description: `Rollback restored prior state (${target.action})`,
        deviceName: device.name,
        badgeText: 'Reversed',
        badgeTone: 'blue',
      });

      addToast({
        title: 'Containment Rolled Back (Simulated)',
        message: `${device.name} restored to previous simulated network state.`,
        variant: 'info',
        simulated: true,
      });

      return {
        success: true,
        blockedBySafety: false,
        simulated: true,
        message: `Rolled back ${target.action} on ${device.name}.`,
        auditRecordId: rollbackId,
        previousState: currentStateBeforeRollback,
        newState: restoredState,
      };
    },
    [
      addActivity,
      addToast,
      appendAuditRecord,
      applyNetworkState,
      auditLogs,
      devices,
      markAuditReversed,
      markDestinationBlocked,
      updateIncidentStatus,
    ],
  );

  const runAttackScenario = useCallback(
    async (scenarioId: AttackScenarioId) => {
      setActiveScenario(scenarioId);
      const nowIso = new Date().toISOString();
      const shortClock = new Date().toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });

      if (scenarioId === 'brute_force') {
        const target = devices.find((d) => d.id === 'DEV-MRI-01') ?? devices[0];
        const breakdown = buildRiskBreakdown(82, 0.94, target.safetyTier, 40, 2);
        const evt: TelemetryEvent = {
          id: `EVT-${Math.floor(1000 + Math.random() * 8999)}`,
          timestamp: nowIso,
          deviceId: target.id,
          deviceName: target.name,
          sourceIp: '10.24.30.91',
          destinationIp: target.ipAddress,
          protocol: 'SSH',
          port: 22,
          bytesTransferred: 92_400,
          requestsPerMin: 264,
          detectionMethod: 'rule',
          ruleName: 'RULE-SSH-BRUTE-SIM',
          severity: 'critical',
          severityScore: 82,
          confidence: 0.94,
          isFalsePositive: false,
          linkedIncidentId: 'INC-SIM-BF-01',
          description: '[Simulated] 24 rapid SSH root brute-force attempts against MRI-01.',
          isSimulated: true,
        };
        prependEvent(evt);
        updateDevice(target.id, {
          riskScore: breakdown.accumulatedScore,
          status: 'under_review',
          currentReqPerMin: 264,
          lastSeen: nowIso,
        });
        const inc: Incident = {
          id: 'INC-SIM-BF-01',
          deviceId: target.id,
          deviceName: target.name,
          deviceType: target.type,
          safetyTier: target.safetyTier,
          inUse: target.inUse,
          detectionType: 'Simulated Brute Force Attack',
          triggeredRule: 'RULE-SSH-BRUTE-SIM',
          summary: 'Simulated rapid SSH credential brute-force burst detected on MRI-01.',
          evidence: [
            '24 failed SSH root login attempts in 30 seconds.',
            'Risk score crossed 100-point incident creation threshold.',
            'In-Use Lock active: MRI scan in progress.',
          ],
          riskScore: breakdown.accumulatedScore,
          riskBreakdown: breakdown,
          severity: scoreToSeverity(breakdown.accumulatedScore),
          status: 'open',
          approvalState: 'pending',
          recommendedLevel: 'L3',
          recommendedPlaybookId: 'PB-01',
          recommendedPlaybookName: 'PB-01: Enforce Clinical Allowlist (L3)',
          recommendationReason:
            'Restrict SSH management access to authorized clinical workstations without interrupting MRI scan.',
          safetyRestrictions: [
            'Tier 3 Patient-Critical: Full Isolation (L5) blocked during active scan.',
          ],
          assignedAnalyst: APP_CONFIG.analyst.name,
          createdAt: nowIso,
          updatedAt: nowIso,
          relatedEventIds: [evt.id],
          isSimulated: true,
        };
        upsertIncident(inc);
        bumpTrafficPoint(24, 14);
        addActivity({
          id: `FEED-${Date.now()}`,
          timestamp: nowIso,
          description: 'Brute Force Scenario injected (Score 130.5)',
          deviceName: target.name,
          badgeText: 'Simulated',
          badgeTone: 'amber',
        });
        addToast({
          title: 'Scenario Triggered: Brute Force Attack',
          message: `${target.name} risk score updated to ${breakdown.accumulatedScore}. Incident INC-SIM-BF-01 created.`,
          variant: 'warning',
          simulated: true,
        });
        return;
      }

      if (scenarioId === 'suspicious_outbound') {
        const target = devices.find((d) => d.id === 'DEV-PUMP-04') ?? devices[1];
        const maliciousIp = '203.0.113.219';
        const breakdown = buildRiskBreakdown(84, 0.91, target.safetyTier, 32, 0);
        const evt: TelemetryEvent = {
          id: `EVT-${Math.floor(1000 + Math.random() * 8999)}`,
          timestamp: nowIso,
          deviceId: target.id,
          deviceName: target.name,
          sourceIp: target.ipAddress,
          destinationIp: maliciousIp,
          protocol: 'HTTPS',
          port: 443,
          bytesTransferred: 540_000,
          requestsPerMin: 175,
          detectionMethod: 'rule',
          ruleName: 'RULE-C2-OUTBOUND-SIM',
          severity: 'critical',
          severityScore: 84,
          confidence: 0.91,
          isFalsePositive: false,
          linkedIncidentId: 'INC-SIM-C2-02',
          description: `[Simulated] Infusion Pump beaconing to flagged external C2 ${maliciousIp}.`,
          isSimulated: true,
        };
        prependEvent(evt);
        addSuspiciousDestination({
          ip: maliciousIp,
          asn: 'AS64599 (Simulated C2 Node)',
          category: 'Command & Control',
          risk: 'critical',
          hitCount: 16,
          affectedDevices: [target.name],
          blocked: false,
        });
        updateDevice(target.id, {
          riskScore: breakdown.accumulatedScore,
          status: 'under_review',
          currentReqPerMin: 175,
          lastSeen: nowIso,
        });
        upsertIncident({
          id: 'INC-SIM-C2-02',
          deviceId: target.id,
          deviceName: target.name,
          deviceType: target.type,
          safetyTier: target.safetyTier,
          inUse: target.inUse,
          detectionType: 'Simulated C2 Exfiltration Beacon',
          triggeredRule: 'RULE-C2-OUTBOUND-SIM',
          summary: `Periodic outbound C2 beacons from ${target.name} to ${maliciousIp}.`,
          evidence: [
            `16 outbound TLS sessions to flagged threat IP ${maliciousIp}.`,
            'Destination absent from Hospital Clinical Allowlist.',
          ],
          riskScore: breakdown.accumulatedScore,
          riskBreakdown: breakdown,
          severity: 'critical',
          status: 'open',
          approvalState: 'pending',
          recommendedLevel: 'L2',
          recommendedPlaybookId: 'PB-01',
          recommendedPlaybookName: 'PB-01: Block Malicious Destination (L2)',
          recommendationReason: `Drop outbound packets to ${maliciousIp} while keeping ICU infusion telemetry operational.`,
          safetyRestrictions: ['Tier 3 Active Infusion Pump: L5 disconnected locked.'],
          assignedAnalyst: APP_CONFIG.analyst.name,
          createdAt: nowIso,
          updatedAt: nowIso,
          relatedEventIds: [evt.id],
          isSimulated: true,
        });
        bumpTrafficPoint(19, 22);
        addActivity({
          id: `FEED-${Date.now()}`,
          timestamp: nowIso,
          description: `Suspicious outbound C2 (${maliciousIp}) detected`,
          deviceName: target.name,
          badgeText: 'Simulated',
          badgeTone: 'amber',
        });
        addToast({
          title: 'Scenario Triggered: Suspicious Outbound C2',
          message: `${target.name} flagged communicating with ${maliciousIp}. Recommend L2 Block.`,
          variant: 'warning',
          simulated: true,
        });
        return;
      }

      if (scenarioId === 'abnormal_traffic') {
        const target = devices.find((d) => d.id === 'DEV-MON-02') ?? devices[2];
        const breakdown = buildRiskBreakdown(76, 0.88, target.safetyTier, 34, 1);
        appendCusumPoint({
          time: shortClock,
          deviceId: target.id,
          deviceName: target.name,
          baseline: target.baselineReqPerMin,
          observed: 285,
          cusumValue: 22.8,
          threshold: 12,
          isAnomaly: true,
          isConfirmedIncident: true,
        });
        const evt: TelemetryEvent = {
          id: `EVT-${Math.floor(1000 + Math.random() * 8999)}`,
          timestamp: nowIso,
          deviceId: target.id,
          deviceName: target.name,
          sourceIp: target.ipAddress,
          destinationIp: '10.24.11.255',
          protocol: 'MQTT',
          port: 1883,
          bytesTransferred: 880_000,
          requestsPerMin: 285,
          detectionMethod: 'cusum',
          ruleName: 'CUSUM-RATE-ANOMALY-SIM',
          severity: 'high',
          severityScore: 76,
          confidence: 0.88,
          isFalsePositive: false,
          linkedIncidentId: 'INC-2026-082',
          description: '[Simulated] CUSUM statistic spiked to 22.8 (threshold 12.0) on Monitor-02.',
          isSimulated: true,
        };
        prependEvent(evt);
        updateDevice(target.id, {
          riskScore: breakdown.accumulatedScore,
          currentReqPerMin: 285,
          status: 'under_review',
          lastSeen: nowIso,
        });
        bumpTrafficPoint(32, 28);
        addActivity({
          id: `FEED-${Date.now()}`,
          timestamp: nowIso,
          description: 'CUSUM threshold crossed (22.8 > 12.0)',
          deviceName: target.name,
          badgeText: 'Simulated',
          badgeTone: 'amber',
        });
        addToast({
          title: 'Scenario Triggered: Abnormal Traffic (CUSUM)',
          message: `CUSUM drift reached 22.8 on ${target.name}. Traffic burst visible in Threat Detection.`,
          variant: 'warning',
          simulated: true,
        });
        return;
      }

      if (scenarioId === 'multi_device_anomaly') {
        const targets = ['DEV-LAB-03', 'DEV-PUMP-02', 'DEV-PRT-07']
          .map((id) => devices.find((d) => d.id === id))
          .filter((d): d is NonNullable<typeof d> => Boolean(d));

        for (const dev of targets) {
          await executeContainment({
            deviceId: dev.id,
            level: dev.safetyTier === 1 ? 'L4' : 'L1',
            reason: '[Simulated] Automated response to coordinated multi-device anomaly spike.',
            performedBy: 'TriageGuard Automation',
          });
        }
        bumpTrafficPoint(41, 35);
        return;
      }

      // False Positive Scenario: Legitimate MRI DICOM post-scan upload burst
      const mri = devices.find((d) => d.id === 'DEV-MRI-01') ?? devices[0];
      const fpEvent: TelemetryEvent = {
        id: `EVT-${Math.floor(1000 + Math.random() * 8999)}`,
        timestamp: nowIso,
        deviceId: mri.id,
        deviceName: mri.name,
        sourceIp: mri.ipAddress,
        destinationIp: '10.24.0.15',
        protocol: 'DICOM',
        port: 104,
        bytesTransferred: 12_400_000,
        requestsPerMin: 192,
        detectionMethod: 'cusum',
        ruleName: 'CUSUM-DICOM-BURST-FP',
        severity: 'low',
        severityScore: 20,
        confidence: 0.42,
        isFalsePositive: true,
        description:
          '[Simulated False Positive] Benign post-scan DICOM transfer to authorized PACS server 10.24.0.15.',
        isSimulated: true,
      };
      prependEvent(fpEvent);
      addSafetyEvent({
        id: `SAF-${Math.floor(300 + Math.random() * 699)}`,
        timestamp: nowIso,
        deviceId: mri.id,
        deviceName: mri.name,
        tier: mri.safetyTier,
        controlTriggered: 'In-Use Device Lock & Allowlist Check',
        attemptedAction: 'Automated Containment Suppressed',
        outcome: 'verified',
        message: 'Verified benign DICOM burst to hospital PACS 10.24.0.15; zero containment disruption.',
      });
      addActivity({
        id: `FEED-${Date.now()}`,
        timestamp: nowIso,
        description: 'False Positive cleared (Benign DICOM Burst)',
        deviceName: mri.name,
        badgeText: 'Success',
        badgeTone: 'green',
      });
      addToast({
        title: 'Scenario Triggered: False Positive Cleared',
        message: `DICOM burst on ${mri.name} verified benign; In-Use Lock prevented disruption.`,
        variant: 'success',
        simulated: true,
      });
    },
    [
      addActivity,
      addSafetyEvent,
      addSuspiciousDestination,
      addToast,
      appendCusumPoint,
      bumpTrafficPoint,
      devices,
      executeContainment,
      prependEvent,
      setActiveScenario,
      updateDevice,
      upsertIncident,
    ],
  );

  const resetAllSimulation = useCallback(async () => {
    resetDevices();
    resetIncidents();
    resetDashboardFeeds();
    await resetSafetyAndAudit();
    addToast({
      title: 'Simulation Reset',
      message: 'All devices, incidents, network states, and hash-chained audit logs restored to baseline.',
      variant: 'info',
      simulated: true,
    });
  }, [addToast, resetDashboardFeeds, resetDevices, resetIncidents, resetSafetyAndAudit]);

  return {
    devices,
    incidents,
    executeContainment,
    rollbackAuditRecord,
    runAttackScenario,
    resetAllSimulation,
  };
}
