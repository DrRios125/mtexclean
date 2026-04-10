import "client-only";

import { proposalPdfGenerator } from "@/lib/pdf/proposalPdfGenerator";
import { proposalPdfMapper } from "@/lib/pdf/proposalPdfMapper";
import { settingsService } from "@/lib/services/settings-service";
import { proposalVersionService } from "@/lib/services/proposal-version-service";
import type { Proposal, ProposalAddOn, Signature, ProposalVersion } from "@/lib/types/entities";
import { nowIso } from "@/lib/utils/dates";
import { hashString } from "@/lib/utils/hash";
import { safeJsonStringify } from "@/lib/utils/json";

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function buildFilename(proposal: Proposal, version: ProposalVersion) {
  const lengthLabel =
    version.proposalLengthType === "Short Proposal" ? "short" : "full";
  return `${slugify(proposal.proposalNumber)}-v${version.versionNumber}-${lengthLabel}-signed.pdf`;
}

export const signedProposalPdfService = {
  async generateSignedPdf(params: {
    proposal: Proposal;
    version: ProposalVersion;
    addOns: ProposalAddOn[];
    signature: Signature;
    signatureDataUrl: string | null;
  }) {
    const generatedAt = nowIso();
    const sourceSnapshot = await proposalVersionService.ensureVersionSnapshot(
      params.proposal,
      params.version,
    );
    const signatureSettings = await settingsService.getSignatureSettings();
    const model = await proposalPdfMapper.mapProposalVersion({
      proposal: params.proposal,
      version: params.version,
      addOns: params.addOns,
      sourceSnapshot,
      status: "Signed",
      generatedAt,
      isHistoricalVersion: params.proposal.currentVersionId !== params.version.id,
      approvalStatement: signatureSettings.approvalStatement,
      signature: {
        signerName: params.signature.signerName,
        signerEmail: params.signature.signerEmail,
        signerTitle: params.signature.signerTitle,
        signedAt: params.signature.signedAt,
        signatureImageUrl: params.signatureDataUrl,
      },
    });
    const payloadHash = hashString(safeJsonStringify(model));
    const blob = await proposalPdfGenerator.renderBlob(model);

    return {
      generatedAt,
      payloadHash,
      model,
      blob,
      filename: buildFilename(params.proposal, params.version),
    };
  },
};
