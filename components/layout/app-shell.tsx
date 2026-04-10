"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";

import { useAuth } from "@/lib/auth/auth-context";
import { AppHeader } from "@/components/layout/app-header";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { MobileNav } from "@/components/layout/mobile-nav";
import { FullScreenLoader } from "@/components/shared/full-screen-loader";
import { OfflineBanner } from "@/components/sync/offline-banner";

export function ProtectedAppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { isReady, user } = useAuth();

  useEffect(() => {
    if (isReady && !user) {
      router.replace("/login");
    }
  }, [isReady, router, user]);

  if (!isReady) {
    return <FullScreenLoader />;
  }

  if (!user) {
    return (
      <FullScreenLoader
        title="Redirecting to sign in"
        description="This workspace requires a valid authenticated or local device session before it opens."
      />
    );
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,rgba(217,194,154,0.22),transparent_28%),radial-gradient(circle_at_top_right,rgba(15,92,91,0.12),transparent_24%),linear-gradient(180deg,#f7f3eb_0%,#f8faf8_36%,#f5f8f7_100%)]">
      <div className="mx-auto flex min-h-screen max-w-[1680px]">
        <AppSidebar userName={user.name} />
        <div className="flex min-w-0 flex-1 flex-col pb-24 xl:pb-0">
          <AppHeader />
          <OfflineBanner />
          <main className="flex-1 px-4 py-6 md:px-6 lg:px-8 lg:py-8">
            {children}
          </main>
        </div>
      </div>
      <MobileNav />
    </div>
  );
}
