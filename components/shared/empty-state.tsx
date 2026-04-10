import Link from "next/link";
import type { LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionHref,
  actionLabel,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  actionHref?: string;
  actionLabel?: string;
}) {
  return (
    <Card className="border-dashed border-border/80 bg-white/70">
      <CardContent className="flex flex-col items-center gap-5 px-6 py-12 text-center">
        <div className="flex size-16 items-center justify-center rounded-[1.5rem] bg-secondary/70 text-secondary-foreground">
          <Icon className="size-7" />
        </div>
        <div className="space-y-2">
          <h3 className="font-heading text-2xl text-foreground">{title}</h3>
          <p className="max-w-lg text-sm leading-6 text-muted-foreground">
            {description}
          </p>
        </div>
        {actionHref && actionLabel ? (
          <Button asChild size="lg">
            <Link href={actionHref}>{actionLabel}</Link>
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}
