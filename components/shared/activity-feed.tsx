import { History } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { AuditLog } from "@/lib/types/entities";
import { formatDateTime } from "@/lib/utils/dates";
import { getAuditSummary } from "@/lib/utils/audit";

export function ActivityFeed({
  items,
  title = "Recent Activity",
  emptyMessage = "Activity from saves, edits, and future workflow events will appear here.",
}: {
  items: AuditLog[];
  title?: string;
  emptyMessage?: string;
}) {
  return (
    <Card className="border-white/80 bg-white/88">
      <CardHeader className="border-b border-border/60">
        <div className="flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-2xl bg-secondary/65 text-secondary-foreground">
            <History className="size-5" />
          </div>
          <CardTitle>{title}</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="px-5 py-5">
        {items.length === 0 ? (
          <p className="text-sm leading-6 text-muted-foreground">{emptyMessage}</p>
        ) : (
          <div className="space-y-4">
            {items.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-border/70 bg-background/75 px-4 py-4"
              >
                <p className="text-sm font-medium text-foreground">
                  {getAuditSummary(item)}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs uppercase tracking-[0.18em] text-muted-foreground">
                  <span>{item.entityType}</span>
                  <span>&middot;</span>
                  <span>{formatDateTime(item.createdAt)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
