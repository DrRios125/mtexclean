import "server-only";

import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { nowIso } from "@/lib/utils/dates";
import { createId } from "@/lib/utils/id";

export const serverAuditLogService = {
  async record(params: {
    workspaceId: string;
    entityType: string;
    entityId: string;
    action: string;
    details?: Record<string, unknown>;
    actorAuthUserId?: string;
  }) {
    const admin = getSupabaseAdminClient();
    const timestamp = nowIso();

    const { error } = await admin.from("audit_logs").insert({
      id: createId("audit"),
      workspace_id: params.workspaceId,
      entity_type: params.entityType,
      entity_id: params.entityId,
      action: params.action,
      details_json: JSON.stringify(params.details ?? {}),
      last_modified_by: params.actorAuthUserId || null,
      created_at: timestamp,
      updated_at: timestamp,
      synced_at: timestamp,
    });

    if (error) {
      throw new Error(error.message);
    }
  },
};
