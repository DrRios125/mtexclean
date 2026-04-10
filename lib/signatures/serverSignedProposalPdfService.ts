import "server-only";

import { serverProposalPdfGenerator } from "@/lib/pdf/serverProposalPdfGenerator";
import type {
  ProposalPdfDocumentModel,
  ProposalPdfSignatureSummary,
} from "@/lib/pdf/pdfTypes";
import { hashString } from "@/lib/utils/hash";
import { safeJsonStringify } from "@/lib/utils/json";

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function buildSignedModel(params: {
  snapshot: ProposalPdfDocumentModel;
  signature: ProposalPdfSignatureSummary;
  generatedAt: string;
}) {
  const metadataKeywords = Array.from(
    new Set([...params.snapshot.metadata.keywords, "signed", "remote approval"]),
  );

  return {
    ...params.snapshot,
    proposal: {
      ...params.snapshot.proposal,
      status: "Signed" as const,
      generatedAt: params.generatedAt,
      isLockedVersion: true,
      artifactType: "signed" as const,
    },
    approval: {
      ...params.snapshot.approval,
      heading: "Approved To Proceed",
      status: "signed" as const,
      signature: params.signature,
    },
    appendix: params.snapshot.appendix
      ? {
          ...params.snapshot.appendix,
          issueDate: params.generatedAt,
          signature: params.signature,
        }
      : params.snapshot.appendix,
    metadata: {
      ...params.snapshot.metadata,
      title: `Signed ${params.snapshot.proposal.proposalNumber} ${params.snapshot.proposal.versionLabel}`,
      subject: `Signed proposal for ${params.snapshot.preparedFor.companyName}`,
      keywords: metadataKeywords,
    },
  } satisfies ProposalPdfDocumentModel;
}

export const serverSignedProposalPdfService = {
  async generateFromDeliverySnapshot(params: {
    snapshot: ProposalPdfDocumentModel;
    signerName: string;
    signerEmail: string;
    signerTitle: string;
    signedAt: string;
    signatureImageUrl: string | null;
  }) {
    const model = buildSignedModel({
      snapshot: params.snapshot,
      generatedAt: params.signedAt,
      signature: {
        signerName: params.signerName.trim(),
        signerEmail: params.signerEmail.trim(),
        signerTitle: params.signerTitle.trim(),
        signedAt: params.signedAt,
        signatureImageUrl: params.signatureImageUrl,
      },
    });
    const buffer = await serverProposalPdfGenerator.renderBuffer(model);
    const payloadHash = hashString(safeJsonStringify(model));

    return {
      model,
      buffer,
      payloadHash,
      generatedAt: params.signedAt,
      filename: `${slugify(params.snapshot.proposal.proposalNumber)}-v${params.snapshot.proposal.versionNumber}-signed.pdf`,
    };
  },
};
