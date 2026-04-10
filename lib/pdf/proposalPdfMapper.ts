import "client-only";

import { pdfAssetService } from "@/lib/pdf/pdfAssetService";
import { buildProposalPdfDocumentModel } from "@/lib/pdf/proposalPdfBuildUtils";
import type { ProposalPdfDocumentModel } from "@/lib/pdf/pdfTypes";
import type { Proposal, ProposalAddOn, ProposalStatus, ProposalVersion } from "@/lib/types/entities";

export const proposalPdfMapper = {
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
    const assets = await pdfAssetService.resolveAssets(params.sourceSnapshot.brand.logoRef);

    return buildProposalPdfDocumentModel({
      ...params,
      assets,
    });
  },
};
