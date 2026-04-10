"use client";

import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function CollapsiblePanel({
  title,
  description,
  defaultOpen = true,
  children,
  className,
}: {
  title: string;
  description?: string;
  defaultOpen?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <details
      open={defaultOpen}
      className={cn(
        "group rounded-[1.75rem] border border-white/80 bg-white/88 shadow-[0_18px_50px_-38px_rgba(15,42,51,0.4)]",
        className,
      )}
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-5">
        <div>
          <h3 className="font-heading text-2xl text-foreground">{title}</h3>
          {description ? (
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              {description}
            </p>
          ) : null}
        </div>
        <div className="flex size-11 items-center justify-center rounded-2xl bg-muted text-muted-foreground transition-transform group-open:rotate-180">
          <ChevronDown className="size-5" />
        </div>
      </summary>
      <div className="border-t border-border/60 px-5 py-5">{children}</div>
    </details>
  );
}
