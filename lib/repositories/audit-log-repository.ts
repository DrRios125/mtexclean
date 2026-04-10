import "client-only";

import { db } from "@/lib/db/dexie";
import type { AuditLog } from "@/lib/types/entities";
import { sortByCreatedAtDesc } from "@/lib/utils/dates";

export interface AuditLogRepository {
  listRecent(limit?: number): Promise<AuditLog[]>;
  create(entry: AuditLog): Promise<void>;
}

class DexieAuditLogRepository implements AuditLogRepository {
  async listRecent(limit = 12) {
    const items = sortByCreatedAtDesc(await db.auditLogs.toArray());
    return items.slice(0, limit);
  }

  async create(entry: AuditLog) {
    await db.auditLogs.add(entry);
  }
}

export const auditLogRepository: AuditLogRepository =
  new DexieAuditLogRepository();
