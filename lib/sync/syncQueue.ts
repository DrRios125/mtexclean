import "client-only";

import type { Transaction } from "dexie";

import { db } from "@/lib/db/dexie";
import {
  buildQueueItemId,
  buildRecordSyncStateId,
  createBlankQueueItem,
  createBlankRecordSyncState,
  getLocalTable,
} from "@/lib/sync/syncHelpers";
import {
  activeSyncEntityTypes,
  type SyncRuntimeContext,
  type SyncSummary,
} from "@/lib/sync/syncTypes";
import type {
  RecordSyncState,
  SyncEntityType,
  SyncOperation,
  SyncQueueItem,
} from "@/lib/types/entities";
import { nowIso } from "@/lib/utils/dates";

let trackingPaused = false;
let runtimeContext: SyncRuntimeContext = {
  canSync: false,
  workspaceId: "",
  authUserId: "",
};

function buildRetryAt(attemptCount: number) {
  const delayMinutes = Math.min(30, Math.max(1, attemptCount) * 2);
  return new Date(Date.now() + delayMinutes * 60_000).toISOString();
}

export const syncQueueService = {
  getRuntimeContext() {
    return runtimeContext;
  },

  setRuntimeContext(nextContext: SyncRuntimeContext) {
    runtimeContext = nextContext;
  },

  isTrackingPaused() {
    return trackingPaused;
  },

  async withTrackingPaused<T>(callback: () => Promise<T>) {
    trackingPaused = true;

    try {
      return await callback();
    } finally {
      trackingPaused = false;
    }
  },

  queueChangeInTransaction(params: {
    entityType: SyncEntityType;
    entityId: string;
    operation: SyncOperation;
    payload?: Record<string, unknown>;
    transaction: Transaction;
  }) {
    if (trackingPaused || !params.entityId) {
      return;
    }

    const timestamp = nowIso();
    const queueId = buildQueueItemId(params.entityType, params.entityId);
    const workspaceId =
      (params.payload?.workspaceId as string | undefined) ?? runtimeContext.workspaceId;
    const queueTable = params.transaction.table("syncQueue");
    const stateTable = params.transaction.table("recordSyncStates");

    if (!runtimeContext.canSync || !workspaceId) {
      const localOnlyState: RecordSyncState = {
        ...createBlankRecordSyncState(params.entityType, params.entityId, workspaceId),
        status: "local-only",
        pendingOperation: "",
        updatedAt: timestamp,
      };

      void stateTable.put(localOnlyState);
      void queueTable.delete(queueId);
      return;
    }

    const queueItem: SyncQueueItem = {
      ...createBlankQueueItem(params.entityType, params.entityId, workspaceId),
      operation: params.operation,
      status: "pending",
      payloadJson: JSON.stringify(
        params.payload
          ? { ...params.payload, workspaceId: params.payload.workspaceId ?? workspaceId }
          : { id: params.entityId, workspaceId },
      ),
      nextRetryAt: timestamp,
      updatedAt: timestamp,
    };
    const state: RecordSyncState = {
      ...createBlankRecordSyncState(params.entityType, params.entityId, workspaceId),
      status: "pending-sync",
      pendingOperation: params.operation,
      updatedAt: timestamp,
    };

    void queueTable.put(queueItem);
    void stateTable.put(state);
  },

  async enqueueChange(params: {
    entityType: SyncEntityType;
    entityId: string;
    operation: SyncOperation;
    payload?: Record<string, unknown>;
  }) {
    if (!params.entityId) {
      return;
    }

    const timestamp = nowIso();
    const workspaceId =
      (params.payload?.workspaceId as string | undefined) ?? runtimeContext.workspaceId;

    if (!runtimeContext.canSync || !workspaceId) {
      await db.recordSyncStates.put({
        ...createBlankRecordSyncState(params.entityType, params.entityId, workspaceId),
        status: "local-only",
        pendingOperation: "",
        updatedAt: timestamp,
      });
      await db.syncQueue.delete(buildQueueItemId(params.entityType, params.entityId));
      return;
    }

    await db.syncQueue.put({
      ...createBlankQueueItem(params.entityType, params.entityId, workspaceId),
      operation: params.operation,
      status: "pending",
      payloadJson: JSON.stringify(
        params.payload
          ? { ...params.payload, workspaceId: params.payload.workspaceId ?? workspaceId }
          : { id: params.entityId, workspaceId },
      ),
      nextRetryAt: timestamp,
      updatedAt: timestamp,
    });

    await db.recordSyncStates.put({
      ...createBlankRecordSyncState(params.entityType, params.entityId, workspaceId),
      status: "pending-sync",
      pendingOperation: params.operation,
      updatedAt: timestamp,
    });
  },

  async markProcessing(queueId: string) {
    const timestamp = nowIso();
    await db.syncQueue.update(queueId, {
      status: "processing",
      lastAttemptAt: timestamp,
      updatedAt: timestamp,
    });
  },

  async markFailed(queueId: string, errorMessage: string) {
    const timestamp = nowIso();
    const queueItem = await db.syncQueue.get(queueId);

    if (!queueItem) {
      return;
    }

    const nextAttemptCount = queueItem.attemptCount + 1;
    await db.syncQueue.update(queueId, {
      status: "failed",
      attemptCount: nextAttemptCount,
      lastAttemptAt: timestamp,
      nextRetryAt: buildRetryAt(nextAttemptCount),
      lastError: errorMessage,
      updatedAt: timestamp,
    });

    await db.recordSyncStates.update(buildRecordSyncStateId(queueItem.entityType, queueItem.entityId), {
      status: "sync-error",
      pendingOperation: queueItem.operation,
      lastError: errorMessage,
      updatedAt: timestamp,
    });
  },

  async markConflict(params: {
    entityType: SyncEntityType;
    entityId: string;
    remoteUpdatedAt: string;
    remoteSnapshotJson: string;
    lastError: string;
  }) {
    const queueId = buildQueueItemId(params.entityType, params.entityId);
    const stateId = buildRecordSyncStateId(params.entityType, params.entityId);
    const timestamp = nowIso();

    await db.syncQueue.delete(queueId);
    await db.recordSyncStates.put({
      ...(await db.recordSyncStates.get(stateId)) ??
        createBlankRecordSyncState(params.entityType, params.entityId, runtimeContext.workspaceId),
      id: stateId,
      entityType: params.entityType,
      entityId: params.entityId,
      workspaceId: runtimeContext.workspaceId,
      status: "conflict",
      pendingOperation: "",
      conflictDetectedAt: timestamp,
      remoteUpdatedAt: params.remoteUpdatedAt,
      remoteSnapshotJson: params.remoteSnapshotJson,
      lastError: params.lastError,
      updatedAt: timestamp,
    });
  },

  async markSynced(params: {
    entityType: SyncEntityType;
    entityId: string;
    remoteUpdatedAt: string;
  }) {
    const queueId = buildQueueItemId(params.entityType, params.entityId);
    const stateId = buildRecordSyncStateId(params.entityType, params.entityId);
    const timestamp = nowIso();
    const existingState = await db.recordSyncStates.get(stateId);

    await db.syncQueue.delete(queueId);
    await db.recordSyncStates.put({
      ...(existingState ??
        createBlankRecordSyncState(params.entityType, params.entityId, runtimeContext.workspaceId)),
      id: stateId,
      entityType: params.entityType,
      entityId: params.entityId,
      workspaceId: existingState?.workspaceId ?? runtimeContext.workspaceId,
      status: "synced",
      pendingOperation: "",
      lastError: "",
      conflictDetectedAt: "",
      remoteSnapshotJson: "",
      remoteUpdatedAt: params.remoteUpdatedAt,
      lastSyncedAt: params.remoteUpdatedAt || timestamp,
      updatedAt: timestamp,
    });
  },

  async listPending(limit = 50) {
    const timestamp = nowIso();

    return db.syncQueue
      .filter((item) => item.status !== "failed" || !item.nextRetryAt || item.nextRetryAt <= timestamp)
      .limit(limit)
      .sortBy("updatedAt");
  },

  async listFailed() {
    return db.syncQueue.where("status").equals("failed").toArray();
  },

  async listConflicts() {
    return db.recordSyncStates.where("status").equals("conflict").toArray();
  },

  async getRecordState(entityType: SyncEntityType, entityId: string) {
    return db.recordSyncStates.get(buildRecordSyncStateId(entityType, entityId));
  },

  async getSummary(): Promise<SyncSummary> {
    const states = await db.recordSyncStates.toArray();

    return states.reduce<SyncSummary>(
      (summary, state) => {
        if (state.status === "local-only") {
          summary.localOnly += 1;
        } else if (state.status === "pending-sync") {
          summary.pending += 1;
        } else if (state.status === "synced") {
          summary.synced += 1;
        } else if (state.status === "sync-error") {
          summary.failed += 1;
        } else if (state.status === "conflict") {
          summary.conflicts += 1;
        }

        return summary;
      },
      {
        localOnly: 0,
        pending: 0,
        synced: 0,
        failed: 0,
        conflicts: 0,
      },
    );
  },

  async retryFailed() {
    const failed = await this.listFailed();
    const timestamp = nowIso();

    await Promise.all(
      failed.map((item) =>
        db.syncQueue.update(item.id, {
          status: "pending",
          nextRetryAt: timestamp,
          updatedAt: timestamp,
        }),
      ),
    );
  },

  async clearAll() {
    await db.transaction("rw", [db.syncQueue, db.recordSyncStates, db.syncMetadata], async () => {
      await db.syncQueue.clear();
      await db.recordSyncStates.clear();
      await db.syncMetadata.clear();
    });
  },

  async primeUnsyncedRecords() {
    if (!runtimeContext.canSync || !runtimeContext.workspaceId) {
      return 0;
    }

    let queuedCount = 0;

    for (const entityType of activeSyncEntityTypes) {
      const table = getLocalTable(entityType);
      const records = await table.toArray();

      for (const record of records) {
        const entityId = String(record.id ?? "");

        if (!entityId) {
          continue;
        }

        const existingState = await db.recordSyncStates.get(
          buildRecordSyncStateId(entityType, entityId),
        );

        if (existingState) {
          continue;
        }

        queuedCount += 1;
        await this.enqueueChange({
          entityType,
          entityId,
          operation: "upsert",
          payload: {
            ...record,
            workspaceId: record.workspaceId ?? runtimeContext.workspaceId,
          },
        });
      }
    }

    return queuedCount;
  },
};
