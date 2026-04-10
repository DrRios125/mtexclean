import "client-only";

import { auditLogRepository } from "@/lib/repositories/audit-log-repository";
import type { AuditLog, AuditLogDetails } from "@/lib/types/entities";
import { nowIso } from "@/lib/utils/dates";
import { createId } from "@/lib/utils/id";
import { safeJsonParse, safeJsonStringify } from "@/lib/utils/json";

export const auditLogService = {
  async listRecent(limit?: number) {
    return auditLogRepository.listRecent(limit);
  },

  async listForClient(clientId: string, limit = 8) {
    const recent = await auditLogRepository.listRecent(100);

    return recent
      .filter((entry) => {
        if (entry.entityId === clientId) {
          return true;
        }

        const details = safeJsonParse<AuditLogDetails>(entry.detailsJson, {});
        return details.clientId === clientId;
      })
      .slice(0, limit);
  },

  async record(params: {
    entityType: string;
    entityId: string;
    action: string;
    details?: AuditLogDetails;
  }) {
    const timestamp = nowIso();
    const entry: AuditLog = {
      id: createId("audit"),
      entityType: params.entityType,
      entityId: params.entityId,
      action: params.action,
      detailsJson: safeJsonStringify(params.details),
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    await auditLogRepository.create(entry);
  },
};
