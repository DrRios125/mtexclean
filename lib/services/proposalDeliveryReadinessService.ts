import type {
  Proposal,
  ProposalDeliveryMode,
  ProposalVersion,
} from "@/lib/types/entities";
import { hasMeaningfulScopeContent } from "@/lib/utils/proposal-storage";

export interface ProposalDeliveryChecklistItem {
  id: string;
  label: string;
  satisfied: boolean;
  detail?: string;
}

export interface ProposalDeliveryReadiness {
  isReady: boolean;
  checklist: ProposalDeliveryChecklistItem[];
}

function hasPricing(version: ProposalVersion | null) {
  if (!version) {
    return false;
  }

  return (
    (version.basePrice ?? 0) > 0 ||
    (version.oneTimePrice ?? 0) > 0 ||
    (version.startupFee ?? 0) > 0 ||
    (version.consumablesCharge ?? 0) > 0 ||
    (version.addOnsTotal ?? 0) > 0
  );
}

export const proposalDeliveryReadinessService = {
  validate(params: {
    isAuthenticated: boolean;
    proposal: Proposal | null;
    version: ProposalVersion | null;
    recipientEmail: string;
    deliveryMode: ProposalDeliveryMode;
    hasGeneratedPdf: boolean;
    hasUnsavedChanges: boolean;
    previewIsStale: boolean;
    generatedPdfIsStale: boolean;
  }): ProposalDeliveryReadiness {
    const requiresAttachment =
      params.deliveryMode === "attachment_only" ||
      params.deliveryMode === "attachment_and_link";
    const checklist: ProposalDeliveryChecklistItem[] = [
      {
        id: "authenticated-sender",
        label: "Authenticated sender is available",
        satisfied: params.isAuthenticated,
        detail: params.isAuthenticated
          ? undefined
          : "Sign into the cloud workspace before sending proposals.",
      },
      {
        id: "proposal",
        label: "Proposal exists",
        satisfied: Boolean(params.proposal),
      },
      {
        id: "version",
        label: "Proposal version is selected",
        satisfied: Boolean(params.version),
      },
      {
        id: "length",
        label: "Proposal format is selected",
        satisfied: Boolean(params.version?.proposalLengthType),
      },
      {
        id: "unsigned-version",
        label: "Proposal version is not already signed",
        satisfied: Boolean(params.version && !params.version.signedAt && !params.version.signedPdfBlobRef),
        detail:
          params.version && !params.version.signedAt && !params.version.signedPdfBlobRef
            ? undefined
            : "Signed proposal copy delivery is reserved for a later phase.",
      },
      {
        id: "scope",
        label: "Scope content exists",
        satisfied: params.version ? hasMeaningfulScopeContent(params.version) : false,
      },
      {
        id: "pricing",
        label: "Pricing exists",
        satisfied: hasPricing(params.version),
      },
      {
        id: "terms",
        label: "Terms snapshot exists",
        satisfied: Boolean(params.version?.termsBodySnapshot.trim()),
      },
      {
        id: "expiration",
        label: "Expiration date is set",
        satisfied: Boolean(params.version?.expirationDate),
      },
      {
        id: "recipient",
        label: "Recipient email is present",
        satisfied: Boolean(params.recipientEmail.trim()),
      },
      {
        id: "saved",
        label: "Current proposal changes are saved",
        satisfied: !params.hasUnsavedChanges,
        detail: params.hasUnsavedChanges
          ? "Save the proposal before sending it."
          : undefined,
      },
      {
        id: "preview-current",
        label: "Preview is current",
        satisfied: !params.previewIsStale,
        detail: params.previewIsStale
          ? "Regenerate the preview so delivery matches the current proposal version."
          : undefined,
      },
      {
        id: "pdf-current",
        label: requiresAttachment
          ? "Attachment PDF exists and is current"
          : "Latest PDF is not stale",
        satisfied: requiresAttachment
          ? params.hasGeneratedPdf && !params.generatedPdfIsStale
          : !params.generatedPdfIsStale,
        detail: requiresAttachment
          ? params.hasGeneratedPdf
            ? "Regenerate the PDF before sending the attachment."
            : "Generate the PDF before using an attachment delivery mode."
          : params.generatedPdfIsStale
            ? "Regenerate the PDF before delivery so the sent version stays exact."
            : undefined,
      },
    ];

    return {
      isReady: checklist.every((item) => item.satisfied),
      checklist,
    };
  },
};
