import type { AuditLog, AuditLogDetails } from "@/lib/types/entities";
import { safeJsonParse } from "@/lib/utils/json";

export function getAuditDetails(entry: AuditLog) {
  return safeJsonParse<AuditLogDetails>(entry.detailsJson, {});
}

export function getAuditSummary(entry: AuditLog) {
  const details = getAuditDetails(entry);
  return details.summary ?? `${entry.entityType} ${entry.action}`;
}
