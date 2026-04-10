import "client-only";

import { proposalPdfReadinessService } from "@/lib/services/proposalPdfReadinessService";
import type { Proposal, ProposalAddOn, ProposalVersion } from "@/lib/types/entities";
import { parseProposalPreviewSnapshot } from "@/lib/utils/proposal-storage";

export interface ProposalSignatureReadinessItem {
  id: string;
  label: string;
  satisfied: boolean;
  detail?: string;
}

export interface ProposalSignatureReadinessResult {
  isReady: boolean;
  checklist: ProposalSignatureReadinessItem[];
  hasFreshPreview: boolean;
  hasFreshPdf: boolean;
}

export const proposalSignatureReadinessService = {
  validate(params: {
    proposal: Proposal | null;
    version: ProposalVersion | null;
    addOns: ProposalAddOn[];
    isCurrentVersion: boolean;
  }): ProposalSignatureReadinessResult {
    const pdfReadiness = proposalPdfReadinessService.validate({
      proposal: params.proposal,
      version: params.version,
      addOns: params.addOns,
    });
    const previewSnapshot = params.version
      ? parseProposalPreviewSnapshot(params.version)
      : null;
    const hasFreshPreview = Boolean(
      previewSnapshot?.generatedAt &&
        previewSnapshot.versionUpdatedAt === params.version?.updatedAt &&
        previewSnapshot.proposalLengthType === params.version?.proposalLengthType,
    );
    const hasFreshPdf = Boolean(
      params.version?.pdfGeneratedAt &&
        params.version.pdfGeneratedAt >= params.version.updatedAt,
    );
    const pdfChecklist: ProposalSignatureReadinessItem[] = pdfReadiness.checklist
      .filter((item) => item.id !== "proposal-exists")
      .map((item) => ({
        ...item,
        id: `pdf-${item.id}`,
      }));
    const checklist: ProposalSignatureReadinessItem[] = [
      {
        id: "signature-proposal-exists",
        label: "Proposal exists",
        satisfied: Boolean(params.proposal),
      },
      {
        id: "signature-current-version",
        label: "Selected version is the current working version",
        satisfied: params.isCurrentVersion,
        detail: params.isCurrentVersion
          ? undefined
          : "Historical versions are read-only and cannot be signed.",
      },
      {
        id: "signature-status-eligible",
        label: "Proposal status is Draft or Sent",
        satisfied:
          params.proposal?.status === "Draft" || params.proposal?.status === "Sent",
      },
      {
        id: "signature-version-unlocked",
        label: "Current version is unlocked",
        satisfied: Boolean(params.version && !params.version.isLocked),
      },
      {
        id: "signature-not-already-signed",
        label: "Version has not already been signed",
        satisfied: Boolean(
          params.version && !params.version.signedAt && !params.version.signedPdfBlobRef,
        ),
      },
      ...pdfChecklist,
      {
        id: "signature-fresh-artifact",
        label: "Preview or PDF is current for the saved version",
        satisfied: hasFreshPreview || hasFreshPdf,
        detail:
          hasFreshPreview || hasFreshPdf
            ? undefined
            : "Regenerate a preview or PDF after the last saved proposal change before capturing approval.",
      },
    ];

    return {
      isReady: checklist.every((item) => item.satisfied),
      checklist,
      hasFreshPreview,
      hasFreshPdf,
    };
  },
};
