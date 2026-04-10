"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/lib/auth/auth-context";
import { cn } from "@/lib/utils";
import { settingsService } from "@/lib/services/settings-service";
import { getInitials } from "@/lib/utils/formatters";
import { futureNavItems, primaryNavItems, type AppNavItem } from "@/lib/utils/navigation";

function SidebarItem({ item }: { item: AppNavItem }) {
  const pathname = usePathname();
  const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
  const Icon = item.icon;

  if (item.disabled) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-dashed border-border/80 bg-muted/40 px-4 py-3 text-muted-foreground">
        <Icon className="size-5" />
        <div className="flex flex-1 items-center justify-between gap-2">
          <span className="font-medium">{item.label}</span>
          <Badge variant="outline">Soon</Badge>
        </div>
      </div>
    );
  }

  return (
    <Link
      href={item.href}
      className={cn(
        "flex items-center gap-3 rounded-2xl px-4 py-3.5 text-sm font-medium transition-all",
        isActive
          ? "bg-primary text-primary-foreground shadow-lg shadow-primary/20"
          : "text-muted-foreground hover:bg-white hover:text-foreground",
      )}
    >
      <Icon className="size-5" />
      <span>{item.label}</span>
    </Link>
  );
}

export function AppSidebar({ userName }: { userName: string }) {
  const settings = useLiveQuery(() => settingsService.getSettings(), []);
  const { user } = useAuth();

  return (
    <aside className="hidden w-80 shrink-0 xl:flex xl:flex-col xl:gap-6 xl:px-6 xl:py-8">
      <div className="rounded-[2rem] border border-white/80 bg-white/88 p-5 shadow-[0_20px_60px_-38px_rgba(15,42,51,0.45)] backdrop-blur-xl">
        <div className="mb-6 flex items-center gap-4">
          <div className="flex size-14 items-center justify-center rounded-[1.5rem] bg-primary text-primary-foreground shadow-lg shadow-primary/20">
            <span className="font-heading text-xl">M</span>
          </div>
          <div className="min-w-0">
            <p className="truncate font-heading text-xl text-foreground">
              {settings?.companyName ?? "M-Tex Cleaning"}
            </p>
            <p className="text-sm text-muted-foreground">Field Proposal App</p>
          </div>
        </div>

        <div className="space-y-2">
          {primaryNavItems.map((item) => (
            <SidebarItem key={item.href} item={item} />
          ))}
        </div>
      </div>

      <div className="rounded-[2rem] border border-white/80 bg-white/82 p-5 backdrop-blur-xl">
        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.24em] text-muted-foreground">
          Future Modules
        </p>
        <div className="space-y-2">
          {futureNavItems.map((item) => (
            <SidebarItem key={item.label} item={item} />
          ))}
        </div>
      </div>

      <div className="mt-auto rounded-[2rem] border border-white/80 bg-white/82 p-5 backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <Avatar className="size-12 rounded-2xl bg-secondary text-secondary-foreground">
            <AvatarFallback className="rounded-2xl bg-secondary text-secondary-foreground">
              {getInitials(userName)}
            </AvatarFallback>
          </Avatar>
          <div>
            <p className="font-medium text-foreground">{userName}</p>
            <p className="text-sm text-muted-foreground">
              {user?.authMode === "cloud" ? `${user.role} workspace account` : "Local dev account"}
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
}
