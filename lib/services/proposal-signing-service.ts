import "client-only";

import { proposalRepository } from "@/lib/repositories/proposal-repository";
import { signatureRepository } from "@/lib/repositories/signature-repository";
import { auditLogService } from "@/lib/services/audit-log-service";
import { proposalSignatureReadinessService } from "@/lib/services/proposalSignatureReadinessService";
import { proposalVersionService } from "@/lib/services/proposal-version-service";
import { signatureCaptureService } from "@/lib/signatures/signatureCaptureService";
import { signedProposalPdfService } from "@/lib/signatures/signedProposalPdfService";
import { storedFileService } from "@/lib/services/stored-file-service";
import type { Proposal, ProposalAddOn, ProposalVersion, Signature } from "@/lib/types/entities";
import { nowIso } from "@/lib/utils/dates";
import { createId } from "@/lib/utils/id";

async function recordProposalEvent(params: {
  proposal: Proposal;
  version: ProposalVersion;
  action:
    | "signature-opened"
    | "signature-cleared"
    | "signature-captured"
    | "proposal-signed"
    | "signed-pdf-generated"
    | "signed-pdf-viewed"
    | "signed-pdf-downloaded"
    | "signed-pdf-shared"
    | "signed-version-duplicated";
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

export const proposalSigningService = {
  async recordSignatureOpened(proposal: Proposal, version: ProposalVersion) {
    await recordProposalEvent({
      proposal,
      version,
      action: "signature-opened",
      summary: `Opened signature flow for ${proposal.proposalNumber} version ${version.versionNumber}`,
    });
  },

  async recordSignatureCleared(proposal: Proposal, version: ProposalVersion) {
    await recordProposalEvent({
      proposal,
      version,
      action: "signature-cleared",
      summary: `Cleared signature for ${proposal.proposalNumber} version ${version.versionNumber}`,
    });
  },

  async signProposal(params: {
    proposal: Proposal;
    version: ProposalVersion;
    addOns: ProposalAddOn[];
    signerName: string;
    signerEmail: string;
    signerTitle: string;
    signatureDataUrl: string;
  }) {
    const readiness = proposalSignatureReadinessService.validate({
      proposal: params.proposal,
      version: params.version,
      addOns: params.addOns,
      isCurrentVersion: params.proposal.currentVersionId === params.version.id,
    });

    if (!readiness.isReady) {
      const firstIssue = readiness.checklist.find((item) => !item.satisfied);
      throw new Error(firstIssue?.detail || firstIssue?.label || "This proposal is not ready for signature.");
    }

    const signedAt = nowIso();
    let savedSignatureImage: Awaited<
      ReturnType<typeof signatureCaptureService.saveSignatureCapture>
    > | null = null;
    let signedPdfFile: Awaited<
      ReturnType<typeof storedFileService.saveSignedProposalPdf>
    > | null = null;
    let signaturePersisted = false;
    const signature: Signature = {
      id: createId("signature"),
      proposalId: params.proposal.id,
      proposalVersionId: params.version.id,
      proposalDeliveryId: "",
      signerName: params.signerName.trim(),
      signerEmail: params.signerEmail.trim(),
      signerTitle: params.signerTitle.trim(),
      signatureImageRef: "",
      deliveryTokenSnapshot: "",
      source: "tablet",
      signedAt,
      method: "tablet-signature-pad",
      createdAt: signedAt,
      updatedAt: signedAt,
    };

    try {
      savedSignatureImage = await signatureCaptureService.saveSignatureCapture({
        proposalId: params.proposal.id,
        proposalVersionId: params.version.id,
        proposalNumber: params.proposal.proposalNumber,
        versionNumber: params.version.versionNumber,
        dataUrl: params.signatureDataUrl,
      });
      signature.signatureImageRef = savedSignatureImage.id;

      const signedPdf = await signedProposalPdfService.generateSignedPdf({
        proposal: params.proposal,
        version: params.version,
        addOns: params.addOns,
        signature,
        signatureDataUrl: params.signatureDataUrl,
      });
      signedPdfFile = await storedFileService.saveSignedProposalPdf({
        proposalId: params.proposal.id,
        proposalVersionId: params.version.id,
        filename: signedPdf.filename,
        blob: signedPdf.blob,
      });

      await signatureRepository.create(signature);
      signaturePersisted = true;
      await recordProposalEvent({
        proposal: params.proposal,
        version: params.version,
        action: "signature-captured",
        summary: `Captured signature for ${params.proposal.proposalNumber} version ${params.version.versionNumber}`,
      });
      await proposalVersionService.saveSignedArtifacts(params.version, {
        signedPdfBlobRef: signedPdfFile.id,
        signedPdfGeneratedAt: signedPdf.generatedAt,
        signerNameSnapshot: signature.signerName,
        signerEmailSnapshot: signature.signerEmail,
        signedAt,
        lockVersion: true,
      });
      await proposalRepository.update(params.proposal.id, {
        status: "Signed",
        updatedAt: signedAt,
      });

      await recordProposalEvent({
        proposal: params.proposal,
        version: params.version,
        action: "signed-pdf-generated",
        summary: `Generated signed PDF for ${params.proposal.proposalNumber} version ${params.version.versionNumber}`,
      });
      await recordProposalEvent({
        proposal: params.proposal,
        version: params.version,
        action: "proposal-signed",
        summary: `Signed ${params.proposal.proposalNumber} version ${params.version.versionNumber}`,
      });
      await auditLogService.record({
        entityType: "proposal",
        entityId: params.proposal.id,
        action: "status-changed",
        details: {
          proposalId: params.proposal.id,
          proposalNumber: params.proposal.proposalNumber,
          versionId: params.version.id,
          versionNumber: params.version.versionNumber,
          clientId: params.proposal.clientId,
          locationId: params.proposal.locationId,
          status: "Signed",
          summary: `Changed proposal ${params.proposal.proposalNumber} to Signed`,
        },
      });

      return {
        signature,
        signedPdfFile,
        signedPdf,
        signedAt,
      };
    } catch (error) {
      if (signaturePersisted) {
        await signatureRepository.delete(signature.id);
      }

      if (signedPdfFile) {
        await storedFileService.deleteFile(signedPdfFile.id);
      }

      if (savedSignatureImage) {
        await storedFileService.deleteFile(savedSignatureImage.id);
      }

      throw error;
    }
  },

  async duplicateSignedVersionToDraft(proposal: Proposal, version: ProposalVersion) {
    if (!version.signedAt && !version.signedPdfBlobRef) {
      throw new Error("Only signed versions can be duplicated through the signed-to-draft flow.");
    }

    const duplicatedVersion = await proposalVersionService.duplicateVersion(proposal, version.id);
    await recordProposalEvent({
      proposal,
      version: duplicatedVersion,
      action: "signed-version-duplicated",
      summary: `Duplicated signed version ${version.versionNumber} into draft version ${duplicatedVersion.versionNumber}`,
    });

    return duplicatedVersion;
  },

  async getStoredSignedPdf(version: ProposalVersion) {
    if (!version.signedPdfBlobRef) {
      return null;
    }

    if (version.signedPdfBlobRef.startsWith("supabase-storage:")) {
      const response = await fetch(
        `/api/proposals/${version.proposalId}/versions/${version.id}/signed-pdf`,
        {
          cache: "no-store",
        },
      );

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as
          | {
              error?: string;
            }
          | null;

        throw new Error(payload?.error || "Unable to load the signed PDF.");
      }

      return {
        id: version.signedPdfBlobRef,
        filename: response.headers.get("X-Filename") || `${version.id}-signed.pdf`,
        blob: await response.blob(),
        updatedAt:
          response.headers.get("X-Generated-At") ||
          version.signedPdfGeneratedAt ||
          version.updatedAt,
      };
    }

    return storedFileService.getFile(version.signedPdfBlobRef);
  },

  async recordSignedPdfView(proposal: Proposal, version: ProposalVersion) {
    await recordProposalEvent({
      proposal,
      version,
      action: "signed-pdf-viewed",
      summary: `Opened signed PDF for ${proposal.proposalNumber} version ${version.versionNumber}`,
    });
  },

  async recordSignedPdfDownload(proposal: Proposal, version: ProposalVersion) {
    await recordProposalEvent({
      proposal,
      version,
      action: "signed-pdf-downloaded",
      summary: `Downloaded signed PDF for ${proposal.proposalNumber} version ${version.versionNumber}`,
    });
  },

  async recordSignedPdfShare(proposal: Proposal, version: ProposalVersion) {
    await recordProposalEvent({
      proposal,
      version,
      action: "signed-pdf-shared",
      summary: `Shared signed PDF for ${proposal.proposalNumber} version ${version.versionNumber}`,
    });
  },
};
