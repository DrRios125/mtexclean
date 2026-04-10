import { db } from "@/lib/db/dexie";
import { buildLocalRecordFromCloudRow, buildRecordSyncStateId, getLocalTable } from "@/lib/sync/syncHelpers";
import { syncQueueService } from "@/lib/sync/syncQueue";
import type { SyncConflictResolutionInput } from "@/lib/sync/syncTypes";
import { nowIso } from "@/lib/utils/dates";

export function hasSyncConflict(params: {
  localUpdatedAt: string;
  remoteUpdatedAt: string;
  lastSyncedAt: string;
}) {
  if (!params.lastSyncedAt) {
    return false;
  }

  return (
    params.localUpdatedAt > params.lastSyncedAt &&
    params.remoteUpdatedAt > params.lastSyncedAt &&
    params.localUpdatedAt !== params.remoteUpdatedAt
  );
}

export const conflictResolver = {
  async keepLocal(input: SyncConflictResolutionInput) {
    const stateId = buildRecordSyncStateId(input.entityType, input.entityId);
    const localTable = getLocalTable(input.entityType);
    const localRecord = await localTable.get(input.entityId);

    if (!localRecord) {
      throw new Error("The local record is no longer available.");
    }

    await syncQueueService.enqueueChange({
      entityType: input.entityType,
      entityId: input.entityId,
      operation: "upsert",
      payload: {
        ...localRecord,
        updatedAt: localRecord.updatedAt ?? nowIso(),
      },
    });

    await db.recordSyncStates.update(stateId, {
      status: "pending-sync",
      pendingOperation: "upsert",
      conflictDetectedAt: "",
      lastError: "",
      updatedAt: nowIso(),
    });
  },

  async acceptCloud(input: SyncConflictResolutionInput) {
    const stateId = buildRecordSyncStateId(input.entityType, input.entityId);
    const state = await db.recordSyncStates.get(stateId);

    if (!state?.remoteSnapshotJson) {
      throw new Error("No remote conflict snapshot is available to apply.");
    }

    const remoteSnapshot = JSON.parse(state.remoteSnapshotJson) as Record<string, unknown>;
    const localTable = getLocalTable(input.entityType);
    const localRecord = buildLocalRecordFromCloudRow(remoteSnapshot);

    await syncQueueService.withTrackingPaused(async () => {
      if (remoteSnapshot.deleted_at) {
        await localTable.delete(input.entityId);
      } else {
        await localTable.put(localRecord);
      }
    });

    await db.syncQueue.delete(stateId);
    await db.recordSyncStates.update(stateId, {
      status: "synced",
      pendingOperation: "",
      conflictDetectedAt: "",
      remoteSnapshotJson: "",
      lastError: "",
      remoteUpdatedAt:
        typeof remoteSnapshot.updated_at === "string" ? remoteSnapshot.updated_at : "",
      lastSyncedAt:
        typeof remoteSnapshot.updated_at === "string" ? remoteSnapshot.updated_at : nowIso(),
      updatedAt: nowIso(),
    });
  },
};
