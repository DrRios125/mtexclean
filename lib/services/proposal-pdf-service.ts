import "client-only";

import { proposalPdfMapper } from "@/lib/pdf/proposalPdfMapper";
import { proposalPdfGenerator } from "@/lib/pdf/proposalPdfGenerator";
import { auditLogService } from "@/lib/services/audit-log-service";
import { proposalVersionService } from "@/lib/services/proposal-version-service";
import { settingsService } from "@/lib/services/settings-service";
import { storedFileService } from "@/lib/services/stored-file-service";
import type {
  Proposal,
  ProposalAddOn,
  ProposalPreparedBySnapshot,
  ProposalVersion,
} from "@/lib/types/entities";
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

function buildFilename(proposal: Proposal) {
  return `proposal-${slugify(proposal.proposalNumber)}-final.pdf`;
}

async function recordPdfEvent(params: {
  proposal: Proposal;
  version: ProposalVersion;
  action:
    | "preview-generated"
    | "pdf-generated"
    | "pdf-replaced"
    | "pdf-downloaded"
    | "pdf-shared"
    | "pdf-viewed";
  summary: string;
}) {
  await auditLogService.record({
    entityType: "proposal",
    entityId: params.proposal.id,
    action: params.action,
    details: {
      proposalId: params.proposal.id,
      proposalNumber: params.proposal.proposalNumber,
      versionId: params.version.id,
      versionNumber: params.version.versionNumber,
      clientId: params.proposal.clientId,
      locationId: params.proposal.locationId,
      summary: params.summary,
    },
  });
}

export const proposalPdfService = {
  async buildDocumentModel(params: {
    proposal: Proposal;
    version: ProposalVersion;
    addOns: ProposalAddOn[];
    preparedBy?: Partial<ProposalPreparedBySnapshot> | null;
    generatedAt?: string;
  }) {
    const generatedAt = params.generatedAt ?? nowIso();
    const sourceSnapshot = await proposalVersionService.ensureVersionSnapshot(
      params.proposal,
      params.version,
      {
        preparedBy: params.preparedBy,
      },
    );
    const signatureSettings = await settingsService.getSignatureSettings();

    const model = await proposalPdfMapper.mapProposalVersion({
      proposal: params.proposal,
      version: params.version,
      addOns: params.addOns,
      sourceSnapshot,
      status: params.proposal.status,
      generatedAt,
      isHistoricalVersion: params.proposal.currentVersionId !== params.version.id,
      approvalStatement: signatureSettings.approvalStatement,
    });
    const payloadHash = hashString(safeJsonStringify(model));

    return {
      generatedAt,
      payloadHash,
      model,
    };
  },

  async generatePreview(params: {
    proposal: Proposal;
    version: ProposalVersion;
    addOns: ProposalAddOn[];
    preparedBy?: Partial<ProposalPreparedBySnapshot> | null;
  }) {
    const built = await this.buildDocumentModel(params);
    const blob = await proposalPdfGenerator.renderBlob(built.model);

    await proposalVersionService.savePreviewSnapshot(params.version, {
      generatedAt: built.generatedAt,
      proposalLengthType: params.version.proposalLengthType,
      versionUpdatedAt: params.version.updatedAt,
      payloadHash: built.payloadHash,
    });
    await recordPdfEvent({
      proposal: params.proposal,
      version: params.version,
      action: "preview-generated",
      summary: `Generated ${params.version.proposalLengthType || "proposal"} preview for ${params.proposal.proposalNumber}`,
    });

    return {
      ...built,
      blob,
    };
  },

  async generatePdf(params: {
    proposal: Proposal;
    version: ProposalVersion;
    addOns: ProposalAddOn[];
    preparedBy?: Partial<ProposalPreparedBySnapshot> | null;
  }) {
    const built = await this.buildDocumentModel(params);
    const blob = await proposalPdfGenerator.renderBlob(built.model);
    const existingRef = params.version.pdfBlobRef;
    const file = await storedFileService.saveProposalPdf({
      proposalId: params.proposal.id,
      proposalVersionId: params.version.id,
      filename: buildFilename(params.proposal),
      blob,
      existingRef,
    });

    await proposalVersionService.saveGeneratedPdfReference(params.version, {
      pdfBlobRef: file.id,
      pdfGeneratedAt: built.generatedAt,
      payloadHash: built.payloadHash,
    });
    await recordPdfEvent({
      proposal: params.proposal,
      version: params.version,
      action: existingRef ? "pdf-replaced" : "pdf-generated",
      summary: `${
        existingRef ? "Replaced" : "Generated"
      } PDF for ${params.proposal.proposalNumber} version ${params.version.versionNumber}`,
    });

    return {
      ...built,
      blob,
      file,
      filename: file.filename,
    };
  },

  async getStoredPdf(version: ProposalVersion) {
    if (!version.pdfBlobRef) {
      return null;
    }

    return storedFileService.getFile(version.pdfBlobRef);
  },

  async recordDownload(proposal: Proposal, version: ProposalVersion) {
    await recordPdfEvent({
      proposal,
      version,
      action: "pdf-downloaded",
      summary: `Downloaded PDF for ${proposal.proposalNumber} version ${version.versionNumber}`,
    });
  },

  async recordShare(proposal: Proposal, version: ProposalVersion) {
    await recordPdfEvent({
      proposal,
      version,
      action: "pdf-shared",
      summary: `Shared PDF for ${proposal.proposalNumber} version ${version.versionNumber}`,
    });
  },

  async recordView(proposal: Proposal, version: ProposalVersion) {
    await recordPdfEvent({
      proposal,
      version,
      action: "pdf-viewed",
      summary: `Opened generated PDF for ${proposal.proposalNumber} version ${version.versionNumber}`,
    });
  },
};
