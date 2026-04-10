"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, LogOut } from "lucide-react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth/auth-context";
import { SyncStatusPill } from "@/components/sync/sync-status-pill";
import { getInitials } from "@/lib/utils/formatters";
import { getPageMeta } from "@/lib/utils/navigation";

export function AppHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const pageMeta = getPageMeta(pathname);

  return (
    <header className="sticky top-0 z-30 border-b border-white/70 bg-[linear-gradient(180deg,rgba(250,248,244,0.96),rgba(250,248,244,0.82))] backdrop-blur-xl">
      <div className="px-4 py-4 md:px-6 lg:px-8">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex items-start gap-3">
            {pathname !== "/dashboard" && (
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="xl:hidden"
                onClick={() => router.back()}
              >
                <ArrowLeft className="size-4" />
                <span className="sr-only">Back</span>
              </Button>
            )}
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-muted-foreground">
                M-Tex Field Proposal App
              </p>
              <h1 className="font-heading text-3xl text-foreground">
                {pageMeta.title}
              </h1>
              <p className="max-w-3xl text-sm leading-6 text-muted-foreground">
                {pageMeta.description}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <SyncStatusPill />

            {pageMeta.actions.map((action) => {
              const Icon = action.icon;

              return (
                <Button key={`${action.href}-${action.label}`} asChild size="lg">
                  <Link href={action.href}>
                    <Icon className="size-4" />
                    {action.label}
                  </Link>
                </Button>
              );
            })}

            <div className="hidden items-center gap-3 rounded-2xl border border-border/80 bg-white/90 px-3 py-2 sm:flex">
              <Avatar className="size-10 rounded-2xl bg-secondary text-secondary-foreground">
                <AvatarFallback className="rounded-2xl bg-secondary text-secondary-foreground">
                  {getInitials(user?.name ?? "MT")}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">
                  {user?.name ?? "Local Admin"}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {user?.email ?? "device-local"}
                </p>
                <p className="truncate text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                  {user?.authMode === "cloud" ? user.role : "local-dev"}
                </p>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={async () => {
                await logout();
                router.replace("/login");
              }}
            >
              <LogOut className="size-4" />
              Logout
            </Button>
          </div>
        </div>
      </div>
    </header>
  );
}
