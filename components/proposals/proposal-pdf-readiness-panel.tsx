"use client";

import { AlertTriangle, Clock3, FileLock2, FileSearch2 } from "lucide-react";

import type { ProposalPdfReadinessResult } from "@/lib/services/proposalPdfReadinessService";
import { formatDateTime } from "@/lib/utils/dates";
import { Badge } from "@/components/ui/badge";
import { StatusPanel } from "@/components/shared/status-panel";

export function ProposalPdfReadinessPanel({
  readiness,
  hasUnsavedChanges,
  previewGeneratedAt,
  pdfGeneratedAt,
  previewIsStale,
  generatedPdfIsStale,
  isHistoricalVersion,
  isLockedVersion,
}: {
  readiness: ProposalPdfReadinessResult;
  hasUnsavedChanges: boolean;
  previewGeneratedAt: string;
  pdfGeneratedAt: string;
  previewIsStale: boolean;
  generatedPdfIsStale: boolean;
  isHistoricalVersion: boolean;
  isLockedVersion: boolean;
}) {
  const readyChecks = readiness.checklist.filter((item) => item.satisfied).length;
  const summary = `${readyChecks}/${readiness.checklist.length} checks ready`;

  return (
    <StatusPanel title="PDF Readiness" summary={summary} defaultCollapsed>
      <div className="space-y-4">
        {hasUnsavedChanges ? (
          <div className="rounded-[1.25rem] border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 size-4" />
              <p>Unsaved edits are not included in preview or PDF generation. Save this version first.</p>
            </div>
          </div>
        ) : null}

        {isHistoricalVersion || isLockedVersion ? (
          <div className="rounded-[1.25rem] border border-border/70 bg-background/75 p-4">
            <div className="flex flex-wrap items-center gap-2">
              {isHistoricalVersion ? (
                <Badge variant="outline" className="gap-1">
                  <FileSearch2 className="size-3" />
                  Historical Version
                </Badge>
              ) : null}
              {isLockedVersion ? (
                <Badge variant="outline" className="gap-1">
                  <FileLock2 className="size-3" />
                  Locked Snapshot
                </Badge>
              ) : null}
            </div>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              PDF generation is still available for historical and locked versions so stored proposal snapshots can be reproduced without reopening edits.
            </p>
          </div>
        ) : null}

        <div className="space-y-3">
          {readiness.checklist.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between rounded-[1.25rem] border border-border/70 bg-background/75 px-4 py-3"
            >
              <span className="text-sm text-foreground">{item.label}</span>
              <Badge variant={item.satisfied ? "default" : "outline"}>
                {item.satisfied ? "Ready" : "Needed"}
              </Badge>
            </div>
          ))}
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-[1.25rem] border border-border/70 bg-background/75 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              <Clock3 className="size-3.5" />
              Preview
            </div>
            <p className="mt-3 text-sm text-foreground">
              {previewGeneratedAt ? `Generated ${formatDateTime(previewGeneratedAt)}` : "Not generated yet"}
            </p>
            {previewGeneratedAt && previewIsStale ? (
              <p className="mt-2 text-sm text-amber-800">Preview is stale for the saved version.</p>
            ) : null}
          </div>

          <div className="rounded-[1.25rem] border border-border/70 bg-background/75 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              <Clock3 className="size-3.5" />
              Generated PDF
            </div>
            <p className="mt-3 text-sm text-foreground">
              {pdfGeneratedAt ? `Generated ${formatDateTime(pdfGeneratedAt)}` : "No stored PDF yet"}
            </p>
            {pdfGeneratedAt && generatedPdfIsStale ? (
              <p className="mt-2 text-sm text-amber-800">Stored PDF is stale for the saved version.</p>
            ) : null}
          </div>
        </div>
      </div>
    </StatusPanel>
  );
}
