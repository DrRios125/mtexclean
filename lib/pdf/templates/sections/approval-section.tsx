/* eslint-disable jsx-a11y/alt-text */

import { Image, Text, View } from "@react-pdf/renderer";

import type { ProposalPdfDocumentModel } from "@/lib/pdf/pdfTypes";
import {
  formatPdfDate,
  formatPdfDateTime,
  PageFrame,
  pdfSectionStyles,
} from "@/lib/pdf/templates/sections/common";

export function ApprovalSection({
  document,
}: {
  document: ProposalPdfDocumentModel;
}) {
  return (
    <PageFrame document={document}>
      <View style={pdfSectionStyles.sectionCard}>
        <Text style={pdfSectionStyles.sectionLabel}>Approval</Text>
        <Text style={pdfSectionStyles.sectionTitle}>{document.approval.heading}</Text>
        <Text style={pdfSectionStyles.leadBody}>{document.approval.body}</Text>

        <View style={pdfSectionStyles.infoGrid}>
          <View style={[pdfSectionStyles.infoCard, { width: "31%" }]}>
            <Text style={pdfSectionStyles.infoLabel}>Start Date</Text>
            <Text style={pdfSectionStyles.infoValue}>
              {formatPdfDate(document.proposal.startDate)}
            </Text>
          </View>
          <View style={[pdfSectionStyles.infoCard, { width: "31%" }]}>
            <Text style={pdfSectionStyles.infoLabel}>Expiration</Text>
            <Text style={pdfSectionStyles.infoValue}>
              {formatPdfDate(document.proposal.expirationDate)}
            </Text>
          </View>
          <View style={[pdfSectionStyles.infoCard, { width: "31%" }]}>
            <Text style={pdfSectionStyles.infoLabel}>Proposal</Text>
            <Text style={pdfSectionStyles.infoValue}>
              {document.proposal.proposalNumber}
              {"\n"}
              {document.proposal.versionLabel}
            </Text>
          </View>
        </View>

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
              <Text key={`approval-${index}`} style={pdfSectionStyles.approvalLine}>
                {item}
              </Text>
            ))}
          </View>
        )}
      </View>
    </PageFrame>
  );
}
