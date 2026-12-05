import type { AuditLogRecord } from '@/types/playbook';

async function sha256Hex(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoder = new TextEncoder();
    const data = encoder.encode(input);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Deterministic fallback if Web Crypto is unavailable in a non-secure context
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  const part1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const part2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${part1}${part2}`.repeat(4);
}

export function buildAuditHashPayload(
  record: Omit<AuditLogRecord, 'hash' | 'integrityStatus'>,
): string {
  return JSON.stringify({
    id: record.id,
    timestamp: record.timestamp,
    deviceId: record.deviceId,
    action: record.action,
    level: record.level ?? null,
    previousState: record.previousState,
    newState: record.newState,
    performedBy: record.performedBy,
    status: record.status,
    previousHash: record.previousHash,
  });
}

export async function computeAuditHash(
  record: Omit<AuditLogRecord, 'hash' | 'integrityStatus'>,
): Promise<string> {
  return sha256Hex(buildAuditHashPayload(record));
}

export async function verifyAuditChain(
  recordsAscending: AuditLogRecord[],
): Promise<{
  allValid: boolean;
  verifiedIds: string[];
  tamperedIds: string[];
}> {
  const verifiedIds: string[] = [];
  const tamperedIds: string[] = [];
  let expectedPrevHash = '0000000000000000000000000000000000000000000000000000000000000000';

  for (const record of recordsAscending) {
    const recomputed = await computeAuditHash({
      id: record.id,
      timestamp: record.timestamp,
      deviceId: record.deviceId,
      deviceName: record.deviceName,
      incidentId: record.incidentId,
      action: record.action,
      level: record.level,
      previousState: record.previousState,
      newState: record.newState,
      performedBy: record.performedBy,
      actorType: record.actorType,
      status: record.status,
      reason: record.reason,
      previousHash: record.previousHash,
      reversible: record.reversible,
      rolledBackByActionId: record.rolledBackByActionId,
      rollbackOfActionId: record.rollbackOfActionId,
      isSimulated: record.isSimulated,
    });

    const chainMatches = record.previousHash === expectedPrevHash;
    const hashMatches = record.hash === recomputed;

    if (chainMatches && hashMatches) {
      verifiedIds.push(record.id);
    } else {
      tamperedIds.push(record.id);
    }
    expectedPrevHash = record.hash;
  }

  return {
    allValid: tamperedIds.length === 0,
    verifiedIds,
    tamperedIds,
  };
}
