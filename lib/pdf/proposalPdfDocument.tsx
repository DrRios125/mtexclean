import type { ProposalPdfDocumentModel } from "@/lib/pdf/pdfTypes";
import { FullProposalTemplate } from "@/lib/pdf/templates/fullProposalTemplate";
import { ShortProposalTemplate } from "@/lib/pdf/templates/shortProposalTemplate";

export function createProposalPdfDocument(model: ProposalPdfDocumentModel) {
  if (model.proposal.proposalLengthType === "Short Proposal") {
    return <ShortProposalTemplate document={model} />;
  }

  return <FullProposalTemplate document={model} />;
}
