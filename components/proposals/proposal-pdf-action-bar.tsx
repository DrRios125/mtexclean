"use client";

import {
  Download,
  Eye,
  FileText,
  LoaderCircle,
  RefreshCcw,
  Share2,
} from "lucide-react";

import { Button } from "@/components/ui/button";

type PdfAction =
  | "preview"
  | "pdf"
  | "download"
  | "share"
  | "view"
  | "sign"
  | "signed-view"
  | "signed-download"
  | "signed-share"
  | null;

function buttonLabel(action: PdfAction, target: PdfAction, idle: string, busy: string) {
  return action === target ? busy : idle;
}

export function ProposalPdfActionBar({
  isReady,
  hasUnsavedChanges,
  hasGeneratedPdf,
  activeAction,
  onGeneratePreview,
  onGeneratePdf,
  onViewLastPdf,
  onDownloadPdf,
  onSharePdf,
}: {
  isReady: boolean;
  hasUnsavedChanges: boolean;
  hasGeneratedPdf: boolean;
  activeAction: PdfAction;
  onGeneratePreview: () => void;
  onGeneratePdf: () => void;
  onViewLastPdf: () => void;
  onDownloadPdf: () => void;
  onSharePdf: () => void;
}) {
  const disableGeneration = !isReady || hasUnsavedChanges || activeAction !== null;
  const disableStoredPdfActions = !hasGeneratedPdf || activeAction !== null;

  return (
    <div className="flex flex-wrap gap-3">
      <Button type="button" size="lg" variant="outline" onClick={onGeneratePreview} disabled={disableGeneration}>
        {activeAction === "preview" ? <LoaderCircle className="size-4 animate-spin" /> : <Eye className="size-4" />}
        {buttonLabel(activeAction, "preview", "Generate Final Preview", "Generating Final Preview")}
      </Button>
      <Button type="button" size="lg" onClick={onGeneratePdf} disabled={disableGeneration}>
        {activeAction === "pdf" ? <LoaderCircle className="size-4 animate-spin" /> : hasGeneratedPdf ? <RefreshCcw className="size-4" /> : <FileText className="size-4" />}
        {buttonLabel(
          activeAction,
          "pdf",
          hasGeneratedPdf ? "Replace Final Proposal PDF" : "Generate Proposal PDF",
          "Generating Proposal PDF",
        )}
      </Button>
      <Button type="button" size="lg" variant="outline" onClick={onViewLastPdf} disabled={disableStoredPdfActions}>
        {activeAction === "view" ? <LoaderCircle className="size-4 animate-spin" /> : <Eye className="size-4" />}
        {buttonLabel(activeAction, "view", "View Last Final PDF", "Opening Final PDF")}
      </Button>
      <Button type="button" size="lg" variant="outline" onClick={onDownloadPdf} disabled={disableStoredPdfActions}>
        {activeAction === "download" ? <LoaderCircle className="size-4 animate-spin" /> : <Download className="size-4" />}
        {buttonLabel(activeAction, "download", "Download Final PDF", "Preparing Download")}
      </Button>
      <Button type="button" size="lg" variant="outline" onClick={onSharePdf} disabled={disableStoredPdfActions}>
        {activeAction === "share" ? <LoaderCircle className="size-4 animate-spin" /> : <Share2 className="size-4" />}
        {buttonLabel(activeAction, "share", "Share Final PDF", "Preparing Share")}
      </Button>
    </div>
  );
}
