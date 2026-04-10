import type { ReactNode } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function FormSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <Card className="border-white/80 bg-white/88">
      <CardHeader className="border-b border-border/60">
        <CardTitle>{title}</CardTitle>
        {description ? (
          <p className="text-sm leading-6 text-muted-foreground">{description}</p>
        ) : null}
      </CardHeader>
      <CardContent className="px-5 py-5">{children}</CardContent>
    </Card>
  );
}

export function FieldError({ message }: { message?: string }) {
  if (!message) {
    return null;
  }

  return <p className="mt-2 text-sm text-destructive">{message}</p>;
}

export function StickyFormActions({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-20 z-20 mt-6 rounded-[1.75rem] border border-white/80 bg-white/94 px-4 py-4 shadow-[0_22px_60px_-36px_rgba(15,42,51,0.45)] backdrop-blur-xl xl:bottom-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">{children}</div>
    </div>
  );
}
