import { Text, View } from "@react-pdf/renderer";

import type { ProposalPdfDocumentModel } from "@/lib/pdf/pdfTypes";
import {
  LogoBlock,
  PageFrame,
  pdfSectionStyles,
} from "@/lib/pdf/templates/sections/common";

export function AboutSection({
  document,
}: {
  document: ProposalPdfDocumentModel;
}) {
  return (
    <PageFrame
      document={document}
      backgroundImageUrl={document.assets.introImageUrl}
    >
      <LogoBlock document={document} />
      <View style={pdfSectionStyles.sectionCard}>
        <Text style={pdfSectionStyles.sectionLabel}>Introduction</Text>
        <Text style={pdfSectionStyles.sectionTitle}>
          A field-ready proposal built around your facility.
        </Text>
        <Text style={pdfSectionStyles.leadBody}>{document.branding.introNote}</Text>
      </View>

      <View style={pdfSectionStyles.splitGrid}>
        <View style={pdfSectionStyles.splitColumn}>
          <View style={pdfSectionStyles.statCard}>
            <Text style={pdfSectionStyles.statLabel}>Current Provider</Text>
            <Text style={pdfSectionStyles.statValue}>
              {document.clientSummary.currentCleaningProvider}
            </Text>
            <Text style={pdfSectionStyles.statHint}>
              Tailored around the service reality captured during walkthrough and
              pricing review.
            </Text>
          </View>
          <View style={pdfSectionStyles.statCard}>
            <Text style={pdfSectionStyles.statLabel}>Referral Source</Text>
            <Text style={pdfSectionStyles.statValue}>{document.clientSummary.referredBy}</Text>
            <Text style={pdfSectionStyles.statHint}>
              Proposal history and versioning stay preserved from the captured
              proposal snapshot.
            </Text>
          </View>
        </View>

        <View style={pdfSectionStyles.splitColumn}>
          <View style={pdfSectionStyles.sectionCard}>
            <Text style={pdfSectionStyles.sectionLabel}>Why M-Tex</Text>
            <View style={pdfSectionStyles.listSection}>
              {document.branding.guarantees.map((item, index) => (
                <View key={`guarantee-${index}`} style={pdfSectionStyles.listItemRow}>
                  <Text style={pdfSectionStyles.bullet}>•</Text>
                  <Text style={pdfSectionStyles.bulletText}>{item}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>
      </View>
    </PageFrame>
  );
}
