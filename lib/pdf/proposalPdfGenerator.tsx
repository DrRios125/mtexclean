import "client-only";

import { exportFinalProposalPdf } from "@/lib/pdf/proposalFinalPdfClient";
import type { ProposalPdfDocumentModel } from "@/lib/pdf/pdfTypes";

export const proposalPdfGenerator = {
  async renderBlob(model: ProposalPdfDocumentModel) {
    return exportFinalProposalPdf(model);
  },
};
