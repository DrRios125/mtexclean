"use client";

import { AlertTriangle, FileLock2, PenLine } from "lucide-react";

import { StatusPanel } from "@/components/shared/status-panel";
import { Badge } from "@/components/ui/badge";
import type { ProposalSignatureReadinessResult } from "@/lib/services/proposalSignatureReadinessService";

export function ProposalSignatureReadinessPanel({
  readiness,
  hasUnsavedChanges,
  isHistoricalVersion,
  isLockedVersion,
}: {
  readiness: ProposalSignatureReadinessResult;
  hasUnsavedChanges: boolean;
  isHistoricalVersion: boolean;
  isLockedVersion: boolean;
}) {
  const readyChecks = readiness.checklist.filter((item) => item.satisfied).length;
  const summary = `${readyChecks}/${readiness.checklist.length} checks ready`;

  return (
    <StatusPanel title="Signature Readiness" summary={summary} defaultCollapsed>
      <div className="space-y-4">
        {readiness.hasFreshPreview || readiness.hasFreshPdf ? (
          <div className="flex flex-wrap gap-2">
            {readiness.hasFreshPreview ? <Badge variant="secondary">Fresh Preview</Badge> : null}
            {readiness.hasFreshPdf ? <Badge variant="outline">Fresh PDF</Badge> : null}
          </div>
        ) : null}

        {hasUnsavedChanges ? (
          <div className="rounded-[1.25rem] border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 size-4" />
              <p>Save current edits first. Signature capture only applies to the saved proposal version.</p>
            </div>
          </div>
        ) : null}

        {isHistoricalVersion || isLockedVersion ? (
          <div className="rounded-[1.25rem] border border-border/70 bg-background/75 p-4 text-sm text-muted-foreground">
            <div className="flex flex-wrap items-center gap-2">
              {isHistoricalVersion ? (
                <Badge variant="outline" className="gap-1">
                  <PenLine className="size-3" />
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
            <p className="mt-3 leading-6">
              Only the current unlocked Draft or Sent version can be signed. Historical and locked versions stay read-only.
            </p>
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
              {item.detail && !item.satisfied ? (
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.detail}</p>
              ) : null}
            </div>
          ))}
        </div>
      </div>
    </StatusPanel>
  );
}
