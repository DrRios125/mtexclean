import type { Table } from "dexie";

import { db } from "@/lib/db/dexie";
import { syncEntityConfigs, type SyncEntityConfig } from "@/lib/sync/syncTypes";
import type {
  RecordSyncState,
  SyncEntityType,
  SyncMetadataRecord,
  SyncQueueItem,
} from "@/lib/types/entities";
import { nowIso } from "@/lib/utils/dates";

const SYSTEM_REMOTE_FIELDS = new Set([
  "cloud_uuid",
  "synced_at",
  "deleted_at",
  "workspace_id",
  "last_modified_by",
]);

function camelToSnake(value: string) {
  return value.replace(/[A-Z]/g, (segment) => `_${segment.toLowerCase()}`);
}

function snakeToCamel(value: string) {
  return value.replace(/_([a-z])/g, (_, segment: string) => segment.toUpperCase());
}

function transformKeys(value: unknown, converter: (input: string) => string): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => transformKeys(item, converter));
  }

  if (value && typeof value === "object" && !(value instanceof Date)) {
    return Object.entries(value).reduce<Record<string, unknown>>((accumulator, [key, entry]) => {
      accumulator[converter(key)] = transformKeys(entry, converter);
      return accumulator;
    }, {});
  }

  return value;
}

export function toSnakeCaseKeys<T>(value: T) {
  return transformKeys(value, camelToSnake) as Record<string, unknown>;
}

export function toCamelCaseKeys<T>(value: T) {
  return transformKeys(value, snakeToCamel) as Record<string, unknown>;
}

export function buildRecordSyncStateId(entityType: SyncEntityType, entityId: string) {
  return `${entityType}:${entityId}`;
}

export function buildSyncMetadataId(key: string, workspaceId = "") {
  return workspaceId ? `${workspaceId}:${key}` : key;
}

export function buildQueueItemId(entityType: SyncEntityType, entityId: string) {
  return `${entityType}:${entityId}`;
}

export function getSyncEntityConfig(entityType: SyncEntityType): SyncEntityConfig {
  return syncEntityConfigs[entityType];
}

export function getLocalTable(entityType: SyncEntityType) {
  const tableName = syncEntityConfigs[entityType].localTableName;
  return (db as unknown as Record<string, Table<Record<string, unknown>, string>>)[tableName];
}

export function createBlankRecordSyncState(
  entityType: SyncEntityType,
  entityId: string,
  workspaceId = "",
): RecordSyncState {
  const timestamp = nowIso();

  return {
    id: buildRecordSyncStateId(entityType, entityId),
    entityType,
    entityId,
    workspaceId,
    status: "local-only",
    pendingOperation: "",
    lastError: "",
    remoteUpdatedAt: "",
    conflictDetectedAt: "",
    remoteSnapshotJson: "",
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

export function createBlankQueueItem(
  entityType: SyncEntityType,
  entityId: string,
  workspaceId = "",
): SyncQueueItem {
  const timestamp = nowIso();

  return {
    id: buildQueueItemId(entityType, entityId),
    entityType,
    entityId,
    workspaceId,
    operation: "upsert",
    status: "pending",
    payloadJson: "{}",
    attemptCount: 0,
    lastAttemptAt: "",
    nextRetryAt: timestamp,
    lastError: "",
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

export function stripRemoteSystemFields(row: Record<string, unknown>) {
  return Object.entries(row).reduce<Record<string, unknown>>((accumulator, [key, value]) => {
    if (!SYSTEM_REMOTE_FIELDS.has(key)) {
      accumulator[key] = value;
    }

    return accumulator;
  }, {});
}

export function buildCloudRow(
  record: Record<string, unknown>,
  params: {
    workspaceId: string;
    authUserId: string;
  },
) {
  const snakeRecord = toSnakeCaseKeys(record);

  return {
    ...snakeRecord,
    workspace_id:
      typeof snakeRecord.workspace_id === "string" && snakeRecord.workspace_id
        ? snakeRecord.workspace_id
        : params.workspaceId,
    last_modified_by: params.authUserId || null,
    deleted_at:
      typeof snakeRecord.deleted_at === "string" && snakeRecord.deleted_at
        ? snakeRecord.deleted_at
        : null,
    synced_at: nowIso(),
  };
}

export function buildLocalRecordFromCloudRow(row: Record<string, unknown>) {
  const stripped = stripRemoteSystemFields(row);
  return toCamelCaseKeys(stripped);
}

export async function getSyncMetadata<T>(key: string, workspaceId = "") {
  const record = await db.syncMetadata.get(buildSyncMetadataId(key, workspaceId));

  if (!record) {
    return null;
  }

  try {
    return JSON.parse(record.valueJson) as T;
  } catch {
    return null;
  }
}

export async function setSyncMetadata(
  key: string,
  value: unknown,
  workspaceId = "",
) {
  const timestamp = nowIso();
  const id = buildSyncMetadataId(key, workspaceId);
  const existing = await db.syncMetadata.get(id);
  const record: SyncMetadataRecord = {
    id,
    key,
    workspaceId,
    valueJson: JSON.stringify(value),
    createdAt: existing?.createdAt ?? timestamp,
    updatedAt: timestamp,
  };

  await db.syncMetadata.put(record);
}
