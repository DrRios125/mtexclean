"use client";

import { AlertTriangle, Clock3, Link2, MailCheck } from "lucide-react";

import type { ProposalDeliveryReadiness } from "@/lib/services/proposalDeliveryReadinessService";
import { formatDateTime } from "@/lib/utils/dates";
import { StatusPanel } from "@/components/shared/status-panel";
import { Badge } from "@/components/ui/badge";

export function ProposalDeliveryReadinessPanel({
  readiness,
  hasUnsavedChanges,
  previewGeneratedAt,
  pdfGeneratedAt,
  previewIsStale,
  generatedPdfIsStale,
}: {
  readiness: ProposalDeliveryReadiness;
  hasUnsavedChanges: boolean;
  previewGeneratedAt: string;
  pdfGeneratedAt: string;
  previewIsStale: boolean;
  generatedPdfIsStale: boolean;
}) {
  const readyChecks = readiness.checklist.filter((item) => item.satisfied).length;
  const summary = `${readyChecks}/${readiness.checklist.length} checks ready`;

  return (
    <StatusPanel title="Delivery Readiness" summary={summary} defaultCollapsed>
      <div className="space-y-4">
        {hasUnsavedChanges ? (
          <div className="rounded-[1.25rem] border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 size-4" />
              <p>Save this version before sending so the delivery matches the exact proposal snapshot.</p>
            </div>
          </div>
        ) : null}

        <div className="space-y-3">
          {readiness.checklist.map((item) => (
            <div
              key={item.id}
              className="rounded-[1.25rem] border border-border/70 bg-background/75 px-4 py-3"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-foreground">{item.label}</span>
                <Badge variant={item.satisfied ? "default" : "outline"}>
                  {item.satisfied ? "Ready" : "Needed"}
                </Badge>
              </div>
              {!item.satisfied && item.detail ? (
                <p className="mt-2 text-sm text-muted-foreground">{item.detail}</p>
              ) : null}
            </div>
          ))}
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-[1.25rem] border border-border/70 bg-background/75 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              <Clock3 className="size-3.5" />
              Preview Snapshot
            </div>
            <p className="mt-3 text-sm text-foreground">
              {previewGeneratedAt
                ? `Generated ${formatDateTime(previewGeneratedAt)}`
                : "Not generated yet"}
            </p>
            {previewGeneratedAt && previewIsStale ? (
              <p className="mt-2 text-sm text-amber-800">
                Preview is stale for the saved version.
              </p>
            ) : null}
          </div>

          <div className="rounded-[1.25rem] border border-border/70 bg-background/75 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              <MailCheck className="size-3.5" />
              Stored PDF
            </div>
            <p className="mt-3 text-sm text-foreground">
              {pdfGeneratedAt
                ? `Generated ${formatDateTime(pdfGeneratedAt)}`
                : "No generated PDF stored yet"}
            </p>
            {pdfGeneratedAt && generatedPdfIsStale ? (
              <p className="mt-2 text-sm text-amber-800">
                Stored PDF is stale for the saved version.
              </p>
            ) : null}
          </div>
        </div>

        <div className="rounded-[1.25rem] border border-border/70 bg-background/75 p-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            <Link2 className="size-3.5" />
            Stable Delivery Rule
          </div>
          <p className="mt-3 leading-6">
            Email and secure proposal links resolve to a saved delivery snapshot, not live mutable proposal data.
          </p>
        </div>
      </div>
    </StatusPanel>
  );
}
