"use client";

import { Eye, FileText } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTime } from "@/lib/utils/dates";

export function ProposalPdfPreviewPanel({
  previewUrl,
  previewGeneratedAt,
  previewSource,
  previewIsStale,
  proposalLengthType,
}: {
  previewUrl: string;
  previewGeneratedAt: string;
  previewSource: "preview" | "generated-pdf" | "signed-pdf" | null;
  previewIsStale: boolean;
  proposalLengthType: string;
}) {
  return (
    <Card className="border-white/80 bg-white">
      <CardHeader className="border-b border-border/60">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle>Final Proposal Preview</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            {proposalLengthType ? <Badge variant="secondary">{proposalLengthType}</Badge> : null}
            {previewSource === "preview" ? <Badge variant="outline">Current Preview</Badge> : null}
            {previewSource === "generated-pdf" ? <Badge variant="outline">Stored PDF</Badge> : null}
            {previewSource === "signed-pdf" ? <Badge variant="outline">Signed PDF</Badge> : null}
            {previewIsStale ? <Badge variant="outline">Stale</Badge> : null}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 px-5 py-5">
        {previewGeneratedAt ? (
          <p className="text-sm text-muted-foreground">
            {previewSource === "generated-pdf" || previewSource === "signed-pdf" ? "Loaded" : "Generated"} {formatDateTime(previewGeneratedAt)}
          </p>
        ) : null}

        {previewUrl ? (
          <div className="overflow-hidden rounded-[1.5rem] border border-border/70 bg-muted/30">
            <iframe
              title="Proposal PDF preview"
              src={previewUrl}
              className="h-[72vh] w-full"
            />
          </div>
        ) : (
          <div className="rounded-[1.5rem] border border-dashed border-border/70 bg-background/75 px-6 py-12 text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary">
              {previewSource === "generated-pdf" ? <FileText className="size-6" /> : <Eye className="size-6" />}
            </div>
            <p className="mt-5 text-lg font-medium text-foreground">No preview loaded</p>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Generate a final preview to inspect the merged base proposal and pricing appendix, or open the last stored final PDF.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
