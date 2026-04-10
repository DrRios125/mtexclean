import type { LucideIcon } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";

export function StatCard({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: LucideIcon;
  label: string;
  value: string | number;
  hint: string;
}) {
  return (
    <Card className="border-white/80 bg-white/88">
      <CardContent className="flex items-start justify-between gap-4 px-5 py-5">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
            {label}
          </p>
          <p className="font-heading text-4xl text-foreground">{value}</p>
          <p className="text-sm text-muted-foreground">{hint}</p>
        </div>
        <div className="flex size-12 items-center justify-center rounded-2xl bg-secondary/65 text-secondary-foreground">
          <Icon className="size-6" />
        </div>
      </CardContent>
    </Card>
  );
}
