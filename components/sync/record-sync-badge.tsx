"use client";

import { useLiveQuery } from "dexie-react-hooks";

import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/lib/auth/auth-context";
import { syncQueueService } from "@/lib/sync/syncQueue";
import { syncStatusLabels } from "@/lib/sync/syncTypes";
import type { SyncEntityType } from "@/lib/types/entities";

function getBadgeClass(status: keyof typeof syncStatusLabels) {
  if (status === "synced") {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }

  if (status === "pending-sync") {
    return "border-sky-200 bg-sky-50 text-sky-700";
  }

  if (status === "sync-error") {
    return "border-rose-200 bg-rose-50 text-rose-700";
  }

  if (status === "conflict") {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }

  return "border-stone-200 bg-stone-50 text-stone-700";
}

export function RecordSyncBadge({
  entityType,
  entityId,
}: {
  entityType: SyncEntityType;
  entityId: string;
}) {
  const { mode } = useAuth();
  const state = useLiveQuery(
    () => syncQueueService.getRecordState(entityType, entityId),
    [entityType, entityId],
  );

  if (mode !== "cloud") {
    return null;
  }

  const status = state?.status ?? "local-only";

  return (
    <Badge variant="outline" className={getBadgeClass(status)}>
      {syncStatusLabels[status]}
    </Badge>
  );
}
