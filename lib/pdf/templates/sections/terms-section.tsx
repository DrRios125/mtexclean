import { Text, View } from "@react-pdf/renderer";

import type { ProposalPdfDocumentModel } from "@/lib/pdf/pdfTypes";
import {
  PageFrame,
  pdfSectionStyles,
  TermsContent,
} from "@/lib/pdf/templates/sections/common";

export function TermsSection({
  document,
}: {
  document: ProposalPdfDocumentModel;
}) {
  return (
    <PageFrame document={document}>
      <View style={pdfSectionStyles.sectionCard}>
        <Text style={pdfSectionStyles.sectionLabel}>Terms</Text>
        <Text style={pdfSectionStyles.sectionTitle}>{document.terms.title}</Text>
        <TermsContent blocks={document.terms.blocks} />
      </View>
    </PageFrame>
  );
}
