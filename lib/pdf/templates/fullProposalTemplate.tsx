import { Document } from "@react-pdf/renderer";

import type { ProposalPdfDocumentModel } from "@/lib/pdf/pdfTypes";
import { AboutSection } from "@/lib/pdf/templates/sections/about-section";
import { ApprovalSection } from "@/lib/pdf/templates/sections/approval-section";
import { CoverSection } from "@/lib/pdf/templates/sections/cover-section";
import { PricingSection } from "@/lib/pdf/templates/sections/pricing-section";
import { ScopeSection } from "@/lib/pdf/templates/sections/scope-section";
import { TermsSection } from "@/lib/pdf/templates/sections/terms-section";

export function FullProposalTemplate({
  document,
}: {
  document: ProposalPdfDocumentModel;
}) {
  return (
    <Document
      title={document.metadata.title}
      author={document.metadata.author}
      subject={document.metadata.subject}
      keywords={document.metadata.keywords.join(", ")}
      creator="M-Tex Field Proposal App"
      producer="M-Tex Field Proposal App"
    >
      <CoverSection document={document} />
      <AboutSection document={document} />
      <ScopeSection document={document} />
      <PricingSection document={document} />
      <TermsSection document={document} />
      <ApprovalSection document={document} />
    </Document>
  );
}
