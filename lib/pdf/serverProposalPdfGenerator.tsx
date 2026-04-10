import "server-only";

import { exportFinalProposalPdf } from "@/lib/pdf/proposalFinalPdfServer";
import type { ProposalPdfDocumentModel } from "@/lib/pdf/pdfTypes";

export const serverProposalPdfGenerator = {
  async renderBuffer(model: ProposalPdfDocumentModel) {
    return exportFinalProposalPdf(model);
  },
};
