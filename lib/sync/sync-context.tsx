"use client";

import {
  createContext,
  startTransition,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { toast } from "sonner";

import { useAuth } from "@/lib/auth/auth-context";
import { connectivityService } from "@/lib/sync/connectivityService";
import { getSyncMetadata } from "@/lib/sync/syncHelpers";
import { syncEngine } from "@/lib/sync/syncEngine";
import { syncQueueService } from "@/lib/sync/syncQueue";
import type { SyncEntityType } from "@/lib/types/entities";

interface SyncContextValue {
  isOnline: boolean;
  isSyncing: boolean;
  isCloudReady: boolean;
  bootstrapStrategy: string;
  summary: {
    localOnly: number;
    pending: number;
    synced: number;
    failed: number;
    conflicts: number;
  };
  lastRun: {
    completedAt?: string;
    pushed?: number;
    pulled?: number;
  } | null;
  syncNow: (options?: { silent?: boolean }) => Promise<void>;
  retryFailed: () => Promise<void>;
  keepLocalConflict: (entityType: SyncEntityType, entityId: string) => Promise<void>;
  acceptCloudConflict: (entityType: SyncEntityType, entityId: string) => Promise<void>;
}

const SyncContext = createContext<SyncContextValue | null>(null);

const emptySummary = {
  localOnly: 0,
  pending: 0,
  synced: 0,
  failed: 0,
  conflicts: 0,
};

export function SyncProvider({ children }: { children: ReactNode }) {
  const { isReady, user } = useAuth();
  const [isOnline, setIsOnline] = useState(connectivityService.isOnline());
  const [isSyncing, setIsSyncing] = useState(false);
  const summary = useLiveQuery(() => syncQueueService.getSummary(), [user?.workspaceId]);
  const lastRun = useLiveQuery(
    () =>
      user?.workspaceId
        ? getSyncMetadata<{ completedAt?: string; pushed?: number; pulled?: number }>(
            "last-run",
            user.workspaceId,
          )
        : Promise.resolve(null),
    [user?.workspaceId],
  );
  const bootstrapState = useLiveQuery(
    () =>
      user?.workspaceId
        ? getSyncMetadata<{ strategy?: string }>("bootstrap", user.workspaceId)
        : Promise.resolve(null),
    [user?.workspaceId],
  );

  useEffect(() => {
    syncEngine.initializeTrackingHooks();
  }, []);

  useEffect(() => {
    void syncEngine.setSession(user);
  }, [user]);

  useEffect(() => {
    if (!isReady || !user || user.authMode !== "cloud") {
      return;
    }

    void syncEngine.prepareBootstrap(user);
  }, [isReady, user]);

  useEffect(() => {
    return connectivityService.subscribe((online) => {
      startTransition(() => {
        setIsOnline(online);
      });

      if (online && user?.authMode === "cloud") {
        setIsSyncing(true);

        void syncEngine
          .syncNow()
          .catch(() => undefined)
          .finally(() => {
            setIsSyncing(false);
          });
      }
    });
  }, [user]);

  async function handleSync(options?: { silent?: boolean }) {
    if (!user || user.authMode !== "cloud" || !isOnline) {
      if (!options?.silent) {
        toast.info("Cloud sync is unavailable until the device is online.");
      }
      return;
    }

    setIsSyncing(true);

    try {
      const result = await syncEngine.syncNow();

      if (!options?.silent) {
        toast.success(
          `Sync complete. ${result.pushed} pushed, ${result.pulled} pulled.`,
        );
      }
    } catch (error) {
      if (!options?.silent) {
        toast.error(
          error instanceof Error ? error.message : "Sync did not complete.",
        );
      }
    } finally {
      setIsSyncing(false);
    }
  }

  const value: SyncContextValue = {
    isOnline,
    isSyncing,
    isCloudReady: user?.authMode === "cloud",
    bootstrapStrategy: bootstrapState?.strategy ?? "",
    summary: summary ?? emptySummary,
    lastRun: lastRun ?? null,
    async syncNow(options) {
      await handleSync(options);
    },
    async retryFailed() {
      if (!user || user.authMode !== "cloud") {
        return;
      }

      setIsSyncing(true);

      try {
        await syncEngine.retryFailed();
        toast.success("Failed sync items were retried.");
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Retry did not complete.",
        );
      } finally {
        setIsSyncing(false);
      }
    },
    async keepLocalConflict(entityType, entityId) {
      await syncEngine.keepLocalConflict(entityType, entityId);
      toast.success("The local version was queued to replace the cloud copy.");
    },
    async acceptCloudConflict(entityType, entityId) {
      await syncEngine.acceptCloudConflict(entityType, entityId);
      toast.success("The cloud version replaced the local record.");
    },
  };

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export function useSync() {
  const context = useContext(SyncContext);

  if (!context) {
    throw new Error("useSync must be used within SyncProvider.");
  }

  return context;
}
