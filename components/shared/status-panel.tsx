"use client";

import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { useId, useState } from "react";

import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function StatusPanel({
  title,
  summary,
  description,
  defaultCollapsed = false,
  collapsible = true,
  className,
  contentClassName,
  children,
}: {
  title: ReactNode;
  summary?: ReactNode;
  description?: ReactNode;
  defaultCollapsed?: boolean;
  collapsible?: boolean;
  className?: string;
  contentClassName?: string;
  children: ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(collapsible ? !defaultCollapsed : true);
  const contentId = useId();

  return (
    <Card className={cn("border-white/80 bg-white", className)}>
      {collapsible ? (
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={contentId}
          onClick={() => setIsOpen((current) => !current)}
          className={cn(
            "flex w-full items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-background/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
            isOpen && "border-b border-border/60",
          )}
        >
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h3 className="font-heading text-base leading-snug font-medium text-foreground">
                {title}
              </h3>
              {summary ? (
                <span className="text-sm text-muted-foreground">{summary}</span>
              ) : null}
            </div>
            {description ? (
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                {description}
              </p>
            ) : null}
          </div>
          <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-muted text-muted-foreground transition-transform duration-200">
            <ChevronDown className={cn("size-4 transition-transform duration-200", isOpen && "rotate-180")} />
          </span>
        </button>
      ) : (
        <div className="border-b border-border/60 px-5 py-4">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h3 className="font-heading text-base leading-snug font-medium text-foreground">
              {title}
            </h3>
            {summary ? (
              <span className="text-sm text-muted-foreground">{summary}</span>
            ) : null}
          </div>
          {description ? (
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              {description}
            </p>
          ) : null}
        </div>
      )}

      {isOpen ? (
        <div id={contentId} className={cn("px-5 py-5", contentClassName)}>
          {children}
        </div>
      ) : null}
    </Card>
  );
}
