"use client";

import { WifiOff } from "lucide-react";

import { useSync } from "@/lib/sync/sync-context";

export function OfflineBanner() {
  const { isCloudReady, isOnline } = useSync();

  if (!isCloudReady || isOnline) {
    return null;
  }

  return (
    <div className="border-b border-amber-200 bg-amber-50/90 px-4 py-3 text-amber-900 md:px-6 lg:px-8">
      <div className="flex items-center gap-3">
        <WifiOff className="size-4" />
        <p className="text-sm">
          You are offline. Local work remains available and changes will stay queued on
          this iPad until connectivity returns.
        </p>
      </div>
    </div>
  );
}
