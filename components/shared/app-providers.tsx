"use client";

import { useEffect, type ReactNode } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Toaster } from "sonner";

import { AuthProvider } from "@/lib/auth/auth-context";
import { SyncProvider } from "@/lib/sync/sync-context";
import { settingsService } from "@/lib/services/settings-service";
import { getReadableTextColor } from "@/lib/utils/colors";

function BrandThemeSync() {
  const brandColors = useLiveQuery(() => settingsService.getBrandColors(), []);

  useEffect(() => {
    const primary = brandColors?.primary ?? "#0F5C5B";
    const secondary = brandColors?.secondary ?? "#D9C29A";
    const root = document.documentElement;

    root.style.setProperty("--primary", primary);
    root.style.setProperty("--primary-foreground", getReadableTextColor(primary));
    root.style.setProperty("--secondary", secondary);
    root.style.setProperty("--secondary-foreground", getReadableTextColor(secondary));
    root.style.setProperty("--ring", primary);
    root.style.setProperty("--sidebar-primary", primary);
    root.style.setProperty("--sidebar-primary-foreground", getReadableTextColor(primary));
    root.style.setProperty("--sidebar-accent", `${secondary}22`);
  }, [brandColors]);

  return null;
}

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <SyncProvider>
        <BrandThemeSync />
        {children}
        <Toaster
          position="top-center"
          richColors
          closeButton
          toastOptions={{
            className: "rounded-2xl border border-border bg-card text-card-foreground",
          }}
        />
      </SyncProvider>
    </AuthProvider>
  );
}
