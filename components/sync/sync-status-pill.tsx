"use client";

import { CloudOff, LoaderCircle, RefreshCw } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth/auth-context";
import { useSync } from "@/lib/sync/sync-context";
import { formatDateTime } from "@/lib/utils/dates";

export function SyncStatusPill() {
  const { mode } = useAuth();
  const { isCloudReady, isOnline, isSyncing, summary, lastRun, syncNow, retryFailed } =
    useSync();

  if (mode !== "cloud") {
    return (
      <div className="flex items-center gap-2 rounded-2xl border border-border/80 bg-white/90 px-3 py-2">
        <CloudOff className="size-4 text-muted-foreground" />
        <div className="text-left">
          <p className="text-sm font-medium text-foreground">Local Dev Mode</p>
          <p className="text-xs text-muted-foreground">
            Cloud auth and sync are not configured.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border/80 bg-white/90 px-3 py-2">
      <Badge
        variant="outline"
        className={
          isOnline
            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
            : "border-amber-200 bg-amber-50 text-amber-700"
        }
      >
        {isOnline ? "Online" : "Offline"}
      </Badge>
      <Badge variant="secondary">
        {isCloudReady ? `${summary.synced} synced` : "Sign in to sync"}
      </Badge>
      {summary.pending > 0 ? <Badge variant="outline">{summary.pending} pending</Badge> : null}
      {summary.failed > 0 ? (
        <Badge variant="destructive">{summary.failed} failed</Badge>
      ) : null}
      {summary.conflicts > 0 ? (
        <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-700">
          {summary.conflicts} conflict
          {summary.conflicts === 1 ? "" : "s"}
        </Badge>
      ) : null}

      <div className="min-w-0">
        <p className="text-sm font-medium text-foreground">
          {isSyncing ? "Syncing now" : "Cloud sync"}
        </p>
        <p className="truncate text-xs text-muted-foreground">
          {lastRun?.completedAt
            ? `Last sync ${formatDateTime(lastRun.completedAt)}`
            : "No successful sync yet"}
        </p>
      </div>

      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={!isCloudReady || !isOnline || isSyncing}
        onClick={() => {
          void syncNow();
        }}
      >
        {isSyncing ? <LoaderCircle className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
        Sync Now
      </Button>

      {summary.failed > 0 ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            void retryFailed();
          }}
        >
          Retry Failed
        </Button>
      ) : null}
    </div>
  );
}
