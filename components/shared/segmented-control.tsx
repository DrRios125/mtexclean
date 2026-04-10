"use client";

import { cn } from "@/lib/utils";

export interface SegmentedOption {
  label: string;
  value: string;
  description?: string;
}

export function SegmentedControl({
  value,
  onChange,
  options,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  options: SegmentedOption[];
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid gap-2 rounded-[1.5rem] border border-border/70 bg-background/75 p-2 sm:grid-cols-2 xl:grid-cols-3",
        className,
      )}
    >
      {options.map((option) => {
        const isActive = value === option.value;

        return (
          <button
            key={option.value}
            type="button"
            className={cn(
              "min-h-16 rounded-[1.25rem] px-4 py-3 text-left transition-all",
              isActive
                ? "bg-primary text-primary-foreground shadow-lg shadow-primary/20"
                : "bg-white text-foreground hover:bg-muted/80",
            )}
            onClick={() => onChange(option.value)}
          >
            <p className="font-medium">{option.label}</p>
            {option.description ? (
              <p
                className={cn(
                  "mt-1 text-xs leading-5",
                  isActive ? "text-primary-foreground/76" : "text-muted-foreground",
                )}
              >
                {option.description}
              </p>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
