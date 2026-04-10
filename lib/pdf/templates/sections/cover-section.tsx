import { Text, View } from "@react-pdf/renderer";

import type { ProposalPdfDocumentModel } from "@/lib/pdf/pdfTypes";
import {
  formatPdfDate,
  KeyInfoCard,
  LogoBlock,
  PageFrame,
  pdfSectionStyles,
} from "@/lib/pdf/templates/sections/common";

export function CoverSection({
  document,
}: {
  document: ProposalPdfDocumentModel;
}) {
  return (
    <PageFrame
      document={document}
      backgroundImageUrl={document.assets.coverImageUrl}
      hideFooter
    >
      <LogoBlock document={document} />
      <Text style={pdfSectionStyles.eyebrow}>{document.branding.coverHeadline}</Text>
      <Text style={pdfSectionStyles.title}>{document.proposal.title}</Text>
      <Text style={pdfSectionStyles.subtitle}>{document.serviceStatement}</Text>

      <View style={pdfSectionStyles.infoGrid}>
        <KeyInfoCard
          label="Prepared For"
          value={[
            document.preparedFor.companyName,
            document.preparedFor.contactName,
            document.preparedFor.contactTitle,
          ]
            .filter(Boolean)
            .join("\n")}
        />
        <KeyInfoCard
          label="Prepared By"
          value={[
            document.preparedBy.name,
            document.preparedBy.role,
            document.preparedBy.email,
          ]
            .filter(Boolean)
            .join("\n")}
        />
        <KeyInfoCard
          label="Proposal Details"
          value={[
            document.proposal.proposalNumber,
            document.proposal.versionLabel,
            document.proposal.status,
          ]
            .filter(Boolean)
            .join("\n")}
        />
        <KeyInfoCard
          label="Dates"
          value={[
            `Prepared ${formatPdfDate(document.proposal.generatedAt)}`,
            `Start ${formatPdfDate(document.proposal.startDate)}`,
            `Expires ${formatPdfDate(document.proposal.expirationDate)}`,
          ].join("\n")}
        />
      </View>

      <View style={pdfSectionStyles.sectionCard}>
        <Text style={pdfSectionStyles.sectionLabel}>Site Summary</Text>
        <Text style={pdfSectionStyles.sectionTitle}>
          {document.locationSummary.buildingType}
        </Text>
        <Text style={pdfSectionStyles.leadBody}>
          {document.locationSummary.serviceAddress}
        </Text>
        <View style={pdfSectionStyles.chipsRow}>
          <Text style={pdfSectionStyles.chip}>{document.proposal.frequencyLabel}</Text>
          <Text style={pdfSectionStyles.chip}>
            {document.locationSummary.squareFootageLabel}
          </Text>
          {document.proposal.isHistoricalVersion ? (
            <Text style={pdfSectionStyles.chip}>Historical version</Text>
          ) : null}
          {document.proposal.isLockedVersion ? (
            <Text style={pdfSectionStyles.chip}>Locked snapshot</Text>
          ) : null}
        </View>
      </View>
    </PageFrame>
  );
}
