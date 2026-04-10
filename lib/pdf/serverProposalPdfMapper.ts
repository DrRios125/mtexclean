import "server-only";

import { buildProposalPdfDocumentModel } from "@/lib/pdf/proposalPdfBuildUtils";
import type { ProposalPdfDocumentModel } from "@/lib/pdf/pdfTypes";
import { serverPdfAssetService } from "@/lib/pdf/serverPdfAssetService";
import type { Proposal, ProposalAddOn, ProposalStatus, ProposalVersion } from "@/lib/types/entities";

export const serverProposalPdfMapper = {
  async mapProposalVersion(params: {
    proposal: Proposal;
    version: ProposalVersion;
    addOns: ProposalAddOn[];
    sourceSnapshot: ProposalPdfDocumentModel["sourceSnapshot"];
    status: ProposalStatus;
    generatedAt: string;
    isHistoricalVersion: boolean;
    approvalStatement: string;
    signature?: {
      signerName: string;
      signerEmail: string;
      signerTitle: string;
      signedAt: string;
      signatureImageUrl: string | null;
    } | null;
  }): Promise<ProposalPdfDocumentModel> {
    const assets = await serverPdfAssetService.resolveAssets(
      params.sourceSnapshot.brand.logoRef,
    );

    return buildProposalPdfDocumentModel({
      ...params,
      assets,
    });
  },
};
