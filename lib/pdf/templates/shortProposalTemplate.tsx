/* eslint-disable jsx-a11y/alt-text */

import { Document, Image, Text, View } from "@react-pdf/renderer";

import type { ProposalPdfDocumentModel } from "@/lib/pdf/pdfTypes";
import {
  formatPdfDate,
  formatPdfDateTime,
  KeyInfoCard,
  LogoBlock,
  PageFrame,
  pdfSectionStyles,
  TermsContent,
} from "@/lib/pdf/templates/sections/common";
import { formatCurrency } from "@/lib/utils/formatters";

function needsSecondPage(document: ProposalPdfDocumentModel) {
  return (
    document.terms.blocks.length > 4 ||
    document.pricing.addOns.length > 0 ||
    document.pricing.notes.length > 0
  );
}

export function ShortProposalTemplate({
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
      <PageFrame
        document={document}
        backgroundImageUrl={document.assets.coverImageUrl}
      >
        <LogoBlock document={document} />
        <Text style={pdfSectionStyles.eyebrow}>Short Proposal</Text>
        <Text style={pdfSectionStyles.title}>{document.proposal.title}</Text>
        <Text style={pdfSectionStyles.subtitle}>{document.scope.summary}</Text>

        <View style={pdfSectionStyles.infoGrid}>
          <KeyInfoCard
            label="Prepared For"
            value={[
              document.preparedFor.companyName,
              document.preparedFor.contactName,
              document.locationSummary.serviceAddress,
            ]
              .filter(Boolean)
              .join("\n")}
          />
          <KeyInfoCard
            label="Prepared By"
            value={[
              document.preparedBy.name,
              document.proposal.proposalNumber,
              `Prepared ${formatPdfDate(document.proposal.generatedAt)}`,
            ].join("\n")}
          />
        </View>

        <View style={pdfSectionStyles.splitGrid}>
          <View style={pdfSectionStyles.splitColumn}>
            <View style={pdfSectionStyles.statCard}>
              <Text style={pdfSectionStyles.statLabel}>Recurring</Text>
              <Text style={pdfSectionStyles.statValue}>
                {formatCurrency(document.pricing.summary.monthlyTotal)}
              </Text>
              <Text style={pdfSectionStyles.statHint}>{document.proposal.frequencyLabel}</Text>
            </View>
          </View>
          <View style={pdfSectionStyles.splitColumn}>
            <View style={pdfSectionStyles.statCard}>
              <Text style={pdfSectionStyles.statLabel}>One-Time</Text>
              <Text style={pdfSectionStyles.statValue}>
                {formatCurrency(document.pricing.summary.oneTimeTotal)}
              </Text>
              <Text style={pdfSectionStyles.statHint}>
                Expires {formatPdfDate(document.proposal.expirationDate)}
              </Text>
            </View>
          </View>
        </View>

        <View style={pdfSectionStyles.sectionCard}>
          <Text style={pdfSectionStyles.sectionLabel}>Included Scope</Text>
          <View style={pdfSectionStyles.listSection}>
            {document.scope.sections.slice(0, 3).flatMap((section, sectionIndex) =>
              section.bullets.slice(0, 2).map((bullet, bulletIndex) => (
                <View
                  key={`short-scope-${sectionIndex}-${bulletIndex}`}
                  style={pdfSectionStyles.listItemRow}
                >
                  <Text style={pdfSectionStyles.bullet}>•</Text>
                  <Text style={pdfSectionStyles.bulletText}>{bullet}</Text>
                </View>
              )),
            )}
          </View>
        </View>

        <View style={pdfSectionStyles.sectionCard}>
          <Text style={pdfSectionStyles.sectionLabel}>Quality Statement</Text>
          <Text style={pdfSectionStyles.leadBody}>{document.serviceStatement}</Text>
          <View style={pdfSectionStyles.chipsRow}>
            {document.branding.guarantees.slice(0, 3).map((item, index) => (
              <Text key={`short-chip-${index}`} style={pdfSectionStyles.chip}>
                {item}
              </Text>
            ))}
          </View>
        </View>
      </PageFrame>

      {needsSecondPage(document) ? (
        <PageFrame document={document}>
          <View style={pdfSectionStyles.sectionCard}>
            <Text style={pdfSectionStyles.sectionLabel}>Terms Summary</Text>
            <Text style={pdfSectionStyles.sectionTitle}>{document.terms.title}</Text>
            <TermsContent blocks={document.terms.blocks.slice(0, 6)} />
          </View>

          {document.pricing.addOns.length > 0 ? (
            <View style={pdfSectionStyles.sectionCard}>
              <Text style={pdfSectionStyles.sectionLabel}>Options</Text>
              {document.pricing.addOns.map((addOn, index) => (
                <View key={`short-addon-${index}`} style={pdfSectionStyles.tableRow}>
                  <Text style={pdfSectionStyles.tableLabel}>{addOn.label}</Text>
                  <Text style={pdfSectionStyles.tableAmount}>
                    {formatCurrency(addOn.total)}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}

          <View style={pdfSectionStyles.sectionCard}>
            <Text style={pdfSectionStyles.sectionLabel}>
              {document.approval.signature ? "Approved To Proceed" : "Approval Placeholder"}
            </Text>
            <Text style={pdfSectionStyles.leadBody}>{document.approval.body}</Text>
            {document.approval.signature ? (
              <View style={pdfSectionStyles.signatureCard}>
                <View style={pdfSectionStyles.signatureImageWrap}>
                  {document.approval.signature.signatureImageUrl ? (
                    <Image
                      src={document.approval.signature.signatureImageUrl}
                      style={pdfSectionStyles.signatureImage}
                    />
                  ) : (
                    <Text style={pdfSectionStyles.approvalLine}>Signed on file</Text>
                  )}
                </View>
                <View style={pdfSectionStyles.signatureMetaGrid}>
                  <View style={pdfSectionStyles.signatureMetaCard}>
                    <Text style={pdfSectionStyles.signatureMetaLabel}>Signer</Text>
                    <Text style={pdfSectionStyles.signatureMetaValue}>
                      {document.approval.signature.signerName}
                    </Text>
                  </View>
                  <View style={pdfSectionStyles.signatureMetaCard}>
                    <Text style={pdfSectionStyles.signatureMetaLabel}>Signed</Text>
                    <Text style={pdfSectionStyles.signatureMetaValue}>
                      {formatPdfDateTime(document.approval.signature.signedAt)}
                    </Text>
                  </View>
                  {document.approval.signature.signerTitle ? (
                    <View style={pdfSectionStyles.signatureMetaCard}>
                      <Text style={pdfSectionStyles.signatureMetaLabel}>Title</Text>
                      <Text style={pdfSectionStyles.signatureMetaValue}>
                        {document.approval.signature.signerTitle}
                      </Text>
                    </View>
                  ) : null}
                  {document.approval.signature.signerEmail ? (
                    <View style={pdfSectionStyles.signatureMetaCard}>
                      <Text style={pdfSectionStyles.signatureMetaLabel}>Email</Text>
                      <Text style={pdfSectionStyles.signatureMetaValue}>
                        {document.approval.signature.signerEmail}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>
            ) : (
              <View style={pdfSectionStyles.approvalGrid}>
                {document.approval.placeholders.map((item, index) => (
                  <Text key={`short-approval-${index}`} style={pdfSectionStyles.approvalLine}>
                    {item}
                  </Text>
                ))}
              </View>
            )}
          </View>
        </PageFrame>
      ) : null}
    </Document>
  );
}
