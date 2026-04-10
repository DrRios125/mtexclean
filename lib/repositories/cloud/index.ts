"use client";

import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { buildCloudRow } from "@/lib/sync/syncHelpers";
import { syncEntityConfigs } from "@/lib/sync/syncTypes";
import type { SyncEntityType } from "@/lib/types/entities";
import { nowIso } from "@/lib/utils/dates";

interface CloudRepository {
  listUpdatedSince(workspaceId: string, updatedAfter?: string): Promise<Record<string, unknown>[]>;
  upsert(
    workspaceId: string,
    authUserId: string,
    record: Record<string, unknown>,
  ): Promise<void>;
  softDelete(workspaceId: string, authUserId: string, entityId: string): Promise<void>;
}

function createCloudRepository(entityType: SyncEntityType): CloudRepository {
  const config = syncEntityConfigs[entityType];

  return {
    async listUpdatedSince(workspaceId, updatedAfter) {
      const supabase = getSupabaseBrowserClient();

      if (!supabase) {
        return [];
      }

      let query = supabase
        .from(config.cloudTableName)
        .select("*")
        .eq("workspace_id", workspaceId)
        .order("updated_at", { ascending: true });

      if (updatedAfter) {
        query = query.gt("updated_at", updatedAfter);
      }

      const { data, error } = await query;

      if (error) {
        throw new Error(error.message);
      }

      return (data as Record<string, unknown>[] | null) ?? [];
    },

    async upsert(workspaceId, authUserId, record) {
      const supabase = getSupabaseBrowserClient();

      if (!supabase) {
        throw new Error("Supabase is not configured.");
      }

      const { error } = await supabase
        .from(config.cloudTableName)
        .upsert(buildCloudRow(record, { workspaceId, authUserId }), {
          onConflict: "id",
        });

      if (error) {
        throw new Error(error.message);
      }
    },

    async softDelete(workspaceId, authUserId, entityId) {
      const supabase = getSupabaseBrowserClient();

      if (!supabase) {
        throw new Error("Supabase is not configured.");
      }

      const timestamp = nowIso();
      const { error } = await supabase
        .from(config.cloudTableName)
        .update({
          deleted_at: timestamp,
          updated_at: timestamp,
          synced_at: timestamp,
          last_modified_by: authUserId || null,
        })
        .eq("workspace_id", workspaceId)
        .eq("id", entityId);

      if (error) {
        throw new Error(error.message);
      }
    },
  };
}

export const cloudRepositories = {
  clients: createCloudRepository("clients"),
  contacts: createCloudRepository("contacts"),
  locations: createCloudRepository("locations"),
  walkthroughs: createCloudRepository("walkthroughs"),
  proposals: createCloudRepository("proposals"),
  proposalVersions: createCloudRepository("proposalVersions"),
  proposalDeliveries: createCloudRepository("proposalDeliveries"),
  reminders: createCloudRepository("reminders"),
  appSettings: createCloudRepository("appSettings"),
};
