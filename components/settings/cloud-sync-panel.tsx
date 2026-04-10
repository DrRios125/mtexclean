"use client";

import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Download, RefreshCw, Upload, Wifi, WifiOff } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth/auth-context";
import { backupRestoreService } from "@/lib/services/backup-restore-service";
import { useSync } from "@/lib/sync/sync-context";
import { syncQueueService } from "@/lib/sync/syncQueue";
import { syncStatusLabels } from "@/lib/sync/syncTypes";
import { formatDateTime } from "@/lib/utils/dates";

export function CloudSyncPanel() {
  const { mode, user } = useAuth();
  const {
    isOnline,
    isSyncing,
    isCloudReady,
    bootstrapStrategy,
    summary,
    lastRun,
    syncNow,
    retryFailed,
    keepLocalConflict,
    acceptCloudConflict,
  } = useSync();
  const conflicts = useLiveQuery(() => syncQueueService.listConflicts(), [user?.workspaceId]);
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  async function handleExport() {
    try {
      setIsExporting(true);
      const blob = await backupRestoreService.exportBackup();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `mtex-field-proposal-backup-${new Date().toISOString().slice(0, 10)}.json`;
      anchor.click();
      URL.revokeObjectURL(url);
      toast.success("Backup exported.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Backup export failed.",
      );
    } finally {
      setIsExporting(false);
    }
  }

  async function handleImport(file: File) {
    const confirmed = window.confirm(
      "Restore will replace the current local app data on this iPad. Auth accounts are not restored from the backup. Continue?",
    );

    if (!confirmed) {
      return;
    }

    try {
      setIsImporting(true);
      const payload = await backupRestoreService.parseBackupFile(file);
      await backupRestoreService.restoreBackup(payload);
      toast.success("Backup restored locally.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Backup restore failed.",
      );
    } finally {
      setIsImporting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
        <section className="rounded-[1.75rem] border border-white/80 bg-white/88 p-6 shadow-[0_24px_60px_-36px_rgba(15,42,51,0.3)]">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-muted-foreground">
            Account
          </p>
          <div className="mt-4 space-y-3">
            <p className="font-heading text-3xl text-foreground">
              {user?.name ?? "No session"}
            </p>
            <p className="text-sm text-muted-foreground">
              {user?.email ?? "Sign in to connect this iPad to the cloud workspace."}
            </p>
            <div className="grid gap-3 text-sm md:grid-cols-2">
              <div className="rounded-[1.25rem] border border-border/70 bg-background/70 p-4">
                <p className="text-muted-foreground">Auth mode</p>
                <p className="mt-1 font-medium text-foreground">
                  {mode === "cloud" ? "Supabase Auth" : "Local dev fallback"}
                </p>
              </div>
              <div className="rounded-[1.25rem] border border-border/70 bg-background/70 p-4">
                <p className="text-muted-foreground">Role</p>
                <p className="mt-1 font-medium text-foreground">
                  {user?.role ?? "Not signed in"}
                </p>
              </div>
              <div className="rounded-[1.25rem] border border-border/70 bg-background/70 p-4 md:col-span-2">
                <p className="text-muted-foreground">Workspace</p>
                <p className="mt-1 truncate font-mono text-sm text-foreground">
                  {user?.workspaceId || "No cloud workspace attached"}
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-[1.75rem] border border-white/80 bg-white/88 p-6 shadow-[0_24px_60px_-36px_rgba(15,42,51,0.3)]">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-muted-foreground">
            Sync Health
          </p>
          <div className="mt-4 space-y-4">
            <div className="flex items-center gap-3">
              {isOnline ? (
                <Wifi className="size-5 text-emerald-600" />
              ) : (
                <WifiOff className="size-5 text-amber-600" />
              )}
              <div>
                <p className="font-medium text-foreground">
                  {isOnline ? "Online and ready" : "Offline, local mode active"}
                </p>
                <p className="text-sm text-muted-foreground">
                  {lastRun?.completedAt
                    ? `Last successful sync ${formatDateTime(lastRun.completedAt)}`
                    : "No successful sync has completed yet."}
                </p>
              </div>
            </div>

            <div className="grid gap-3 text-sm md:grid-cols-2 xl:grid-cols-3">
              <div className="rounded-[1.25rem] border border-border/70 bg-background/70 p-4">
                <p className="text-muted-foreground">Local only</p>
                <p className="mt-1 font-medium text-foreground">{summary.localOnly}</p>
              </div>
              <div className="rounded-[1.25rem] border border-border/70 bg-background/70 p-4">
                <p className="text-muted-foreground">Pending</p>
                <p className="mt-1 font-medium text-foreground">{summary.pending}</p>
              </div>
              <div className="rounded-[1.25rem] border border-border/70 bg-background/70 p-4">
                <p className="text-muted-foreground">Conflicts</p>
                <p className="mt-1 font-medium text-foreground">{summary.conflicts}</p>
              </div>
              <div className="rounded-[1.25rem] border border-border/70 bg-background/70 p-4">
                <p className="text-muted-foreground">Failed</p>
                <p className="mt-1 font-medium text-foreground">{summary.failed}</p>
              </div>
              <div className="rounded-[1.25rem] border border-border/70 bg-background/70 p-4">
                <p className="text-muted-foreground">Synced</p>
                <p className="mt-1 font-medium text-foreground">{summary.synced}</p>
              </div>
              <div className="rounded-[1.25rem] border border-border/70 bg-background/70 p-4">
                <p className="text-muted-foreground">Bootstrap strategy</p>
                <p className="mt-1 font-medium text-foreground">
                  {bootstrapStrategy || "Waiting for first cloud bootstrap"}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <Button
                type="button"
                size="lg"
                disabled={!isCloudReady || !isOnline || isSyncing}
                onClick={() => {
                  void syncNow();
                }}
              >
                <RefreshCw className={`size-4 ${isSyncing ? "animate-spin" : ""}`} />
                {isSyncing ? "Syncing..." : "Sync Now"}
              </Button>
              {summary.failed > 0 ? (
                <Button
                  type="button"
                  size="lg"
                  variant="outline"
                  onClick={() => {
                    void retryFailed();
                  }}
                >
                  Retry Failed
                </Button>
              ) : null}
            </div>
          </div>
        </section>
      </div>

      <section className="rounded-[1.75rem] border border-white/80 bg-white/88 p-6 shadow-[0_24px_60px_-36px_rgba(15,42,51,0.3)]">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-muted-foreground">
          Backup and Restore
        </p>
        <div className="mt-4 grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
          <div className="space-y-3">
            <p className="font-heading text-2xl text-foreground">Local safety copy</p>
            <p className="text-sm leading-6 text-muted-foreground">
              Export the local app state to JSON for device recovery. Backup files
              include stored proposal PDFs and signature assets, but they do not
              restore auth accounts or Supabase sessions.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button
                type="button"
                size="lg"
                onClick={() => {
                  void handleExport();
                }}
                disabled={isExporting}
              >
                <Download className="size-4" />
                {isExporting ? "Exporting..." : "Export Backup"}
              </Button>
            </div>
          </div>

          <div className="rounded-[1.5rem] border border-dashed border-border/80 bg-background/75 p-5">
            <p className="font-medium text-foreground">Restore from backup</p>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Restore replaces the local app state on this iPad. Use it for deliberate
              recovery, not casual merging.
            </p>
            <Input
              type="file"
              accept="application/json"
              className="mt-4"
              disabled={isImporting}
              onChange={(event) => {
                const file = event.target.files?.[0];

                if (file) {
                  void handleImport(file);
                }

                event.currentTarget.value = "";
              }}
            />
            <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
              <Upload className="size-4" />
              Restores clear current local data, sync queue state, and conflict markers.
            </div>
          </div>
        </div>
      </section>

      {conflicts && conflicts.length > 0 ? (
        <section className="rounded-[1.75rem] border border-amber-200 bg-amber-50/70 p-6 shadow-[0_24px_60px_-36px_rgba(15,42,51,0.2)]">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-amber-800">
            Conflict Queue
          </p>
          <div className="mt-4 space-y-3">
            {conflicts.map((conflict) => (
              <div
                key={conflict.id}
                className="rounded-[1.25rem] border border-amber-200 bg-white/80 p-4"
              >
                <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                  <div>
                    <p className="font-medium text-foreground">
                      {conflict.entityType} / {conflict.entityId}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {syncStatusLabels.conflict}. {conflict.lastError || "Remote and local changes both exist."}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        void keepLocalConflict(conflict.entityType, conflict.entityId);
                      }}
                    >
                      Keep Local
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        void acceptCloudConflict(conflict.entityType, conflict.entityId);
                      }}
                    >
                      Accept Cloud
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
