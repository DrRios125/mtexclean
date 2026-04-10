"use client";

import type { Table } from "dexie";

import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { conflictResolver, hasSyncConflict } from "@/lib/sync/conflictResolver";
import {
  buildCloudRow,
  buildLocalRecordFromCloudRow,
  getLocalTable,
  getSyncMetadata,
  setSyncMetadata,
} from "@/lib/sync/syncHelpers";
import { syncQueueService } from "@/lib/sync/syncQueue";
import { activeSyncEntityTypes, syncEntityConfigs } from "@/lib/sync/syncTypes";
import { auditLogService } from "@/lib/services/audit-log-service";
import type { SessionUser, SyncEntityType } from "@/lib/types/entities";
import { nowIso } from "@/lib/utils/dates";

let hooksInitialized = false;

async function recordSyncAudit(action: string, details: Record<string, unknown>) {
  await auditLogService.record({
    entityType: "sync",
    entityId: details.entityId ? String(details.entityId) : "sync-engine",
    action,
    details: {
      summary:
        typeof details.summary === "string"
          ? details.summary
          : "Processed a sync engine event.",
      ...details,
    },
  });
}

async function fetchRemoteRecord(
  entityType: SyncEntityType,
  entityId: string,
  workspaceId: string,
) {
  const supabase = getSupabaseBrowserClient();

  if (!supabase) {
    return null;
  }

  const config = syncEntityConfigs[entityType];
  const { data, error } = await supabase
    .from(config.cloudTableName)
    .select("*")
    .eq("workspace_id", workspaceId)
    .eq("id", entityId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return (data as Record<string, unknown> | null) ?? null;
}

async function pushQueueItem(queueItem: Awaited<ReturnType<typeof syncQueueService.listPending>>[number]) {
  const supabase = getSupabaseBrowserClient();
  const runtime = syncQueueService.getRuntimeContext();

  if (!supabase || !runtime.canSync || !runtime.workspaceId) {
    throw new Error("Cloud sync is not available for this device session.");
  }

  const config = syncEntityConfigs[queueItem.entityType];
  const state = await syncQueueService.getRecordState(queueItem.entityType, queueItem.entityId);
  const remoteRecord = await fetchRemoteRecord(
    queueItem.entityType,
    queueItem.entityId,
    runtime.workspaceId,
  );

  if (queueItem.operation === "upsert") {
    const payload = JSON.parse(queueItem.payloadJson) as Record<string, unknown>;

    if (
      remoteRecord &&
      hasSyncConflict({
        localUpdatedAt: String(payload.updatedAt ?? ""),
        remoteUpdatedAt: String(remoteRecord.updated_at ?? ""),
        lastSyncedAt: state?.lastSyncedAt ?? "",
      })
    ) {
      await syncQueueService.markConflict({
        entityType: queueItem.entityType,
        entityId: queueItem.entityId,
        remoteUpdatedAt: String(remoteRecord.updated_at ?? ""),
        remoteSnapshotJson: JSON.stringify(remoteRecord),
        lastError: "Remote changes were detected after the last successful sync.",
      });
      await recordSyncAudit("conflict-detected", {
        entityId: queueItem.entityId,
        entityType: queueItem.entityType,
        summary: `Conflict detected for ${queueItem.entityType} ${queueItem.entityId}.`,
      });
      return;
    }

    const row = buildCloudRow(payload, runtime) as Record<string, unknown>;
    const { error } = await supabase
      .from(config.cloudTableName)
      .upsert(row, { onConflict: "id" });

    if (error) {
      throw new Error(error.message);
    }

    await syncQueueService.markSynced({
      entityType: queueItem.entityType,
      entityId: queueItem.entityId,
      remoteUpdatedAt: String(row.updated_at ?? payload.updatedAt ?? nowIso()),
    });

    await recordSyncAudit("record-synced", {
      entityId: queueItem.entityId,
      entityType: queueItem.entityType,
      summary: `Synced ${queueItem.entityType} ${queueItem.entityId}.`,
    });
    return;
  }

  const deletedAt = nowIso();
  const { error } = await supabase
    .from(config.cloudTableName)
    .update({
      deleted_at: deletedAt,
      updated_at: deletedAt,
      last_modified_by: runtime.authUserId || null,
      synced_at: deletedAt,
    })
    .eq("workspace_id", runtime.workspaceId)
    .eq("id", queueItem.entityId);

  if (error) {
    throw new Error(error.message);
  }

  await syncQueueService.markSynced({
    entityType: queueItem.entityType,
    entityId: queueItem.entityId,
    remoteUpdatedAt: deletedAt,
  });
  await recordSyncAudit("record-synced", {
    entityId: queueItem.entityId,
    entityType: queueItem.entityType,
    summary: `Synced delete for ${queueItem.entityType} ${queueItem.entityId}.`,
  });
}

async function pullEntityChanges(entityType: SyncEntityType) {
  const supabase = getSupabaseBrowserClient();
  const runtime = syncQueueService.getRuntimeContext();

  if (!supabase || !runtime.canSync || !runtime.workspaceId) {
    return 0;
  }

  const config = syncEntityConfigs[entityType];
  const cursorKey = `cursor:${entityType}`;
  const cursor = (await getSyncMetadata<{ updatedAt?: string }>(cursorKey, runtime.workspaceId))
    ?.updatedAt;
  let query = supabase
    .from(config.cloudTableName)
    .select("*")
    .eq("workspace_id", runtime.workspaceId)
    .order("updated_at", { ascending: true })
    .limit(200);

  if (cursor) {
    query = query.gt("updated_at", cursor);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(error.message);
  }

  if (!data?.length) {
    return 0;
  }

  const localTable = getLocalTable(entityType) as Table<Record<string, unknown>, string>;
  let latestUpdatedAt = cursor ?? "";
  let appliedCount = 0;

  await syncQueueService.withTrackingPaused(async () => {
    for (const row of data as Array<Record<string, unknown>>) {
      const entityId = String(row.id ?? "");

      if (!entityId) {
        continue;
      }

      latestUpdatedAt = String(row.updated_at ?? latestUpdatedAt);
      const localRecord = await localTable.get(entityId);
      const recordState = await syncQueueService.getRecordState(entityType, entityId);

      if (
        localRecord &&
        hasSyncConflict({
          localUpdatedAt: String(localRecord.updatedAt ?? ""),
          remoteUpdatedAt: String(row.updated_at ?? ""),
          lastSyncedAt: recordState?.lastSyncedAt ?? "",
        })
      ) {
        await syncQueueService.markConflict({
          entityType,
          entityId,
          remoteUpdatedAt: String(row.updated_at ?? ""),
          remoteSnapshotJson: JSON.stringify(row),
          lastError: "Remote changes differ from local edits made after the last sync.",
        });
        continue;
      }

      if (row.deleted_at) {
        await localTable.delete(entityId);
      } else {
        const nextLocalRecord = buildLocalRecordFromCloudRow(row);
        await localTable.put(nextLocalRecord);
      }

      await syncQueueService.markSynced({
        entityType,
        entityId,
        remoteUpdatedAt: String(row.updated_at ?? nowIso()),
      });
      appliedCount += 1;
    }
  });

  if (latestUpdatedAt) {
    await setSyncMetadata(
      cursorKey,
      {
        updatedAt: latestUpdatedAt,
      },
      runtime.workspaceId,
    );
  }

  return appliedCount;
}

async function workspaceHasRemoteData(workspaceId: string) {
  const supabase = getSupabaseBrowserClient();

  if (!supabase) {
    return false;
  }

  const probeTables: SyncEntityType[] = ["clients", "proposals", "walkthroughs"];

  for (const entityType of probeTables) {
    const config = syncEntityConfigs[entityType];
    const { data, error } = await supabase
      .from(config.cloudTableName)
      .select("id")
      .eq("workspace_id", workspaceId)
      .limit(1);

    if (error) {
      throw new Error(error.message);
    }

    if (data && data.length > 0) {
      return true;
    }
  }

  return false;
}

export const syncEngine = {
  initializeTrackingHooks() {
    if (hooksInitialized) {
      return;
    }

    hooksInitialized = true;

    for (const entityType of activeSyncEntityTypes) {
      const table = getLocalTable(entityType) as Table<Record<string, unknown>, string>;

      table.hook("creating", (_primaryKey, obj, transaction) => {
        syncQueueService.queueChangeInTransaction({
          entityType,
          entityId: String(obj.id ?? ""),
          operation: "upsert",
          payload: obj,
          transaction,
        });
      });

      table.hook("updating", (mods, primaryKey, obj, transaction) => {
        syncQueueService.queueChangeInTransaction({
          entityType,
          entityId: String(primaryKey),
          operation: "upsert",
          payload: {
            ...obj,
            ...mods,
          },
          transaction,
        });
      });

      table.hook("deleting", (primaryKey, obj, transaction) => {
        syncQueueService.queueChangeInTransaction({
          entityType,
          entityId: String(primaryKey),
          operation: "delete",
          payload: obj,
          transaction,
        });
      });
    }
  },

  async setSession(user: SessionUser | null) {
    syncQueueService.setRuntimeContext({
      canSync: user?.authMode === "cloud" && Boolean(user.workspaceId),
      workspaceId: user?.workspaceId ?? "",
      authUserId: user?.authUserId ?? "",
    });
  },

  async prepareBootstrap(user: SessionUser | null) {
    if (!user || user.authMode !== "cloud" || !user.workspaceId) {
      return;
    }

    const bootstrapKey = "bootstrap";
    const existingBootstrap = await getSyncMetadata<{ strategy?: string }>(
      bootstrapKey,
      user.workspaceId,
    );

    if (existingBootstrap) {
      return;
    }

    const remoteHasData = await workspaceHasRemoteData(user.workspaceId);

    if (remoteHasData) {
      await setSyncMetadata(
        bootstrapKey,
        {
          strategy: "pull-first",
          initializedAt: nowIso(),
        },
        user.workspaceId,
      );
      return;
    }

    const queuedCount = await syncQueueService.primeUnsyncedRecords();
    await setSyncMetadata(
      bootstrapKey,
      {
        strategy: "push-local",
        initializedAt: nowIso(),
        queuedCount,
      },
      user.workspaceId,
    );
  },

  async syncNow() {
    const runtime = syncQueueService.getRuntimeContext();

    if (!runtime.canSync || !runtime.workspaceId) {
      return {
        pushed: 0,
        pulled: 0,
      };
    }

    await recordSyncAudit("sync-started", {
      entityId: "sync-engine",
      summary: "Started manual or automatic sync.",
    });

    let pushed = 0;
    let pulled = 0;
    let lastQueueId = "";

    try {
      const pending = await syncQueueService.listPending();

      for (const queueItem of pending) {
        lastQueueId = queueItem.id;
        await syncQueueService.markProcessing(queueItem.id);
        await pushQueueItem(queueItem);
        pushed += 1;
      }

      for (const entityType of activeSyncEntityTypes) {
        pulled += await pullEntityChanges(entityType);
      }

      await setSyncMetadata(
        "last-run",
        {
          completedAt: nowIso(),
          pushed,
          pulled,
        },
        runtime.workspaceId,
      );

      await recordSyncAudit("sync-completed", {
        entityId: "sync-engine",
        pushed,
        pulled,
        summary: `Completed sync with ${pushed} pushed and ${pulled} pulled records.`,
      });

      return { pushed, pulled };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "The sync engine failed to complete.";

      if (lastQueueId) {
        await syncQueueService.markFailed(lastQueueId, message);
      }

      await recordSyncAudit("sync-failed", {
        entityId: "sync-engine",
        summary: message,
      });
      throw error;
    }
  },

  async retryFailed() {
    await syncQueueService.retryFailed();
    return this.syncNow();
  },

  async acceptCloudConflict(entityType: SyncEntityType, entityId: string) {
    return conflictResolver.acceptCloud({ entityType, entityId });
  },

  async keepLocalConflict(entityType: SyncEntityType, entityId: string) {
    return conflictResolver.keepLocal({ entityType, entityId });
  },
};
