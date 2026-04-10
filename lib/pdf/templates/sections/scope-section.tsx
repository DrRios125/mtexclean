import { Text, View } from "@react-pdf/renderer";

import type { ProposalPdfDocumentModel } from "@/lib/pdf/pdfTypes";
import {
  PageFrame,
  pdfSectionStyles,
} from "@/lib/pdf/templates/sections/common";

export function ScopeSection({
  document,
}: {
  document: ProposalPdfDocumentModel;
}) {
  return (
    <PageFrame
      document={document}
      backgroundImageUrl={document.assets.sectionImageUrl}
    >
      <View style={pdfSectionStyles.sectionCard}>
        <Text style={pdfSectionStyles.sectionLabel}>Tailored Scope</Text>
        <Text style={pdfSectionStyles.sectionTitle}>Scope of Work</Text>
        <Text style={pdfSectionStyles.leadBody}>
          {document.scope.summary ||
            "Detailed service scope will be finalized from the approved proposal version."}
        </Text>
      </View>

      {document.scope.sections.map((section, sectionIndex) => (
        <View key={`scope-section-${sectionIndex}`} style={pdfSectionStyles.sectionCard}>
          <Text style={pdfSectionStyles.sectionTitle}>{section.title}</Text>
          <View style={pdfSectionStyles.listSection}>
            {section.bullets.map((bullet, bulletIndex) => (
              <View
                key={`scope-bullet-${sectionIndex}-${bulletIndex}`}
                style={pdfSectionStyles.listItemRow}
              >
                <Text style={pdfSectionStyles.bullet}>•</Text>
                <Text style={pdfSectionStyles.bulletText}>{bullet}</Text>
              </View>
            ))}
          </View>
        </View>
      ))}
    </PageFrame>
  );
}
