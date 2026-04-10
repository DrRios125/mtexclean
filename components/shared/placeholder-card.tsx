import type { LucideIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function PlaceholderCard({
  icon: Icon,
  title,
  description,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
}) {
  return (
    <Card className="border-dashed border-border/80 bg-white/70">
      <CardHeader className="border-b border-dashed border-border/70">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex size-11 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
              <Icon className="size-5" />
            </div>
            <CardTitle>{title}</CardTitle>
          </div>
          <Badge variant="outline">Coming Soon</Badge>
        </div>
      </CardHeader>
      <CardContent className="px-5 py-5 text-sm leading-6 text-muted-foreground">
        {description}
      </CardContent>
    </Card>
  );
}
