import { createInitialAuditLogs } from '@/mocks/auditLogs';
import type { AuditLogRecord, PlaybookExecutionRequest, PlaybookExecutionResult } from '@/types/playbook';
import { apiClient, DATA_MODE } from './api';

export const playbookService = {
  async executePlaybook(payload: PlaybookExecutionRequest): Promise<PlaybookExecutionResult> {
    if (DATA_MODE === 'api') {
      return apiClient.post<PlaybookExecutionResult>('/playbooks/execute', payload);
    }
    throw new Error('Mock mode execution is handled through the reactive simulation store.');
  },

  async rollbackAction(auditRecordId: string, performedBy: string): Promise<PlaybookExecutionResult> {
    if (DATA_MODE === 'api') {
      return apiClient.post<PlaybookExecutionResult>('/rollback', {
        auditRecordId,
        performedBy,
      });
    }
    throw new Error('Mock mode rollback is handled through the reactive simulation store.');
  },

  async getAuditLogs(): Promise<AuditLogRecord[]> {
    if (DATA_MODE === 'api') {
      return apiClient.get<AuditLogRecord[]>('/audit-logs');
    }
    return createInitialAuditLogs();
  },
};
