/* eslint-disable jsx-a11y/alt-text */

import {
  Image,
  Page,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";
import type { Style } from "@react-pdf/types";
import type { ReactNode } from "react";

import type {
  ProposalPdfDocumentModel,
  ProposalPdfTermsBlock,
} from "@/lib/pdf/pdfTypes";
import { formatDate, formatDateTime } from "@/lib/utils/dates";

export const pdfSectionStyles = StyleSheet.create({
  page: {
    position: "relative",
    paddingTop: 54,
    paddingBottom: 68,
    paddingHorizontal: 46,
    backgroundColor: "#F8F4EC",
    color: "#173038",
    fontFamily: "Helvetica",
    fontSize: 11,
    lineHeight: 1.45,
  },
  ribbon: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 18,
  },
  heroTint: {
    position: "absolute",
    top: 38,
    right: 38,
    width: 190,
    height: 190,
    borderRadius: 999,
    opacity: 0.18,
  },
  heroImage: {
    position: "absolute",
    top: 18,
    right: 18,
    width: 232,
    height: 232,
    objectFit: "cover",
    opacity: 0.18,
  },
  footer: {
    position: "absolute",
    left: 46,
    right: 46,
    bottom: 22,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#D9D2C6",
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 8.5,
    color: "#66706E",
  },
  logoWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  logo: {
    width: 96,
    height: 32,
    objectFit: "contain",
  },
  wordmark: {
    fontFamily: "Times-Bold",
    fontSize: 19,
    letterSpacing: 0.6,
  },
  eyebrow: {
    marginTop: 18,
    fontSize: 9,
    textTransform: "uppercase",
    letterSpacing: 2.2,
    color: "#65706E",
  },
  title: {
    marginTop: 8,
    fontFamily: "Times-Bold",
    fontSize: 28,
    lineHeight: 1.12,
    color: "#102A31",
  },
  subtitle: {
    marginTop: 10,
    maxWidth: 360,
    fontSize: 12,
    lineHeight: 1.6,
    color: "#53625F",
  },
  infoGrid: {
    marginTop: 22,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  infoCard: {
    width: "48%",
    minHeight: 72,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#DFD8CC",
    backgroundColor: "#FFFCF7",
  },
  infoLabel: {
    fontSize: 8.5,
    textTransform: "uppercase",
    letterSpacing: 1.8,
    color: "#73807B",
  },
  infoValue: {
    marginTop: 8,
    fontSize: 11,
    lineHeight: 1.5,
    color: "#18333A",
  },
  sectionCard: {
    marginTop: 18,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#E2DBD0",
    backgroundColor: "#FFFDF8",
    padding: 18,
  },
  sectionLabel: {
    fontSize: 9,
    textTransform: "uppercase",
    letterSpacing: 2,
    color: "#6C7A75",
  },
  sectionTitle: {
    marginTop: 6,
    fontFamily: "Times-Bold",
    fontSize: 21,
    lineHeight: 1.16,
    color: "#102A31",
  },
  leadBody: {
    marginTop: 12,
    fontSize: 12,
    lineHeight: 1.7,
    color: "#4E5F5C",
  },
  chipsRow: {
    marginTop: 16,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#D5CCBE",
    backgroundColor: "#F7F1E5",
    fontSize: 9,
    color: "#2B4449",
  },
  listSection: {
    marginTop: 14,
    gap: 10,
  },
  listItemRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  bullet: {
    width: 10,
    fontSize: 12,
    color: "#0F5C5B",
  },
  bulletText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 1.55,
    color: "#41534F",
  },
  splitGrid: {
    marginTop: 16,
    flexDirection: "row",
    gap: 14,
  },
  splitColumn: {
    flex: 1,
    gap: 12,
  },
  statCard: {
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#D9D2C6",
    backgroundColor: "#FBF7EF",
  },
  statLabel: {
    fontSize: 9,
    textTransform: "uppercase",
    letterSpacing: 1.9,
    color: "#73807B",
  },
  statValue: {
    marginTop: 8,
    fontFamily: "Times-Bold",
    fontSize: 22,
    color: "#0F2D34",
  },
  statHint: {
    marginTop: 6,
    fontSize: 10,
    color: "#5B6A67",
  },
  tableRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: "#EEE6D9",
  },
  tableLabel: {
    flex: 1,
    fontSize: 10.5,
    color: "#42524F",
  },
  tableAmount: {
    width: 110,
    textAlign: "right",
    fontSize: 10.5,
    color: "#0E2B31",
  },
  tableNote: {
    marginTop: 3,
    fontSize: 8.5,
    color: "#7A8682",
  },
  termsHeading: {
    marginTop: 14,
    fontFamily: "Times-Bold",
    fontSize: 15,
    color: "#0F2C33",
  },
  termsSubheading: {
    marginTop: 12,
    fontFamily: "Helvetica-Bold",
    fontSize: 10.5,
    color: "#24434A",
  },
  termsParagraph: {
    marginTop: 9,
    fontSize: 10.5,
    lineHeight: 1.6,
    color: "#4B5A58",
  },
  termsListItem: {
    marginTop: 7,
    flexDirection: "row",
    gap: 8,
  },
  approvalGrid: {
    marginTop: 22,
    gap: 14,
  },
  approvalLine: {
    paddingTop: 18,
    borderBottomWidth: 1,
    borderBottomColor: "#8C9893",
    fontSize: 10,
    color: "#6B7572",
  },
  signatureCard: {
    marginTop: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#D8D0C1",
    backgroundColor: "#FFFCF6",
    padding: 16,
  },
  signatureImageWrap: {
    height: 92,
    justifyContent: "center",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#D7CEC0",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  signatureImage: {
    width: "100%",
    height: "100%",
    objectFit: "contain",
  },
  signatureMetaGrid: {
    marginTop: 14,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  signatureMetaCard: {
    width: "48%",
    minHeight: 58,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E4DCCD",
    backgroundColor: "#FBF7EE",
  },
  signatureMetaLabel: {
    fontSize: 8,
    textTransform: "uppercase",
    letterSpacing: 1.8,
    color: "#73807B",
  },
  signatureMetaValue: {
    marginTop: 6,
    fontSize: 10,
    lineHeight: 1.45,
    color: "#1A333A",
  },
});

export function PageFrame({
  document,
  children,
  backgroundImageUrl,
  style,
  hideFooter = false,
}: {
  document: ProposalPdfDocumentModel;
  children: ReactNode;
  backgroundImageUrl?: string | null;
  style?: Style | Style[];
  hideFooter?: boolean;
}) {
  const pageStyle = Array.isArray(style)
    ? [pdfSectionStyles.page, ...style]
    : style
      ? [pdfSectionStyles.page, style]
      : [pdfSectionStyles.page];

  return (
    <Page size="LETTER" style={pageStyle} wrap>
      <View
        fixed
        style={[
          pdfSectionStyles.ribbon,
          { backgroundColor: document.branding.primaryColor },
        ]}
      />
      {backgroundImageUrl ? (
        <Image
          fixed
          src={backgroundImageUrl}
          style={pdfSectionStyles.heroImage}
        />
      ) : (
        <View
          fixed
          style={[
            pdfSectionStyles.heroTint,
            { backgroundColor: document.branding.secondaryColor },
          ]}
        />
      )}
      {children}
      {!hideFooter ? <PageFooter document={document} /> : null}
    </Page>
  );
}

export function PageFooter({
  document,
}: {
  document: ProposalPdfDocumentModel;
}) {
  return (
    <View fixed style={pdfSectionStyles.footer}>
      <Text>{document.branding.footerText}</Text>
      <Text>
        {document.proposal.proposalNumber} | {document.proposal.versionLabel}
      </Text>
      <Text
        render={({ pageNumber, totalPages }) =>
          `Page ${pageNumber} of ${totalPages}`
        }
      />
    </View>
  );
}

export function LogoBlock({
  document,
}: {
  document: ProposalPdfDocumentModel;
}) {
  return (
    <View style={pdfSectionStyles.logoWrap}>
      {document.assets.logoUrl ? (
        <Image src={document.assets.logoUrl} style={pdfSectionStyles.logo} />
      ) : (
        <Text style={pdfSectionStyles.wordmark}>{document.branding.companyName}</Text>
      )}
    </View>
  );
}

export function KeyInfoCard({
  label,
  value,
  width = "48%",
}: {
  label: string;
  value: string;
  width?: string;
}) {
  return (
    <View style={[pdfSectionStyles.infoCard, { width }]}>
      <Text style={pdfSectionStyles.infoLabel}>{label}</Text>
      <Text style={pdfSectionStyles.infoValue}>{value}</Text>
    </View>
  );
}

export function TermsContent({
  blocks,
}: {
  blocks: ProposalPdfTermsBlock[];
}) {
  return (
    <View>
      {blocks.map((block, index) => {
        if (block.type === "heading" && block.text) {
          return (
            <Text key={`terms-heading-${index}`} style={pdfSectionStyles.termsHeading}>
              {block.text}
            </Text>
          );
        }

        if (block.type === "subheading" && block.text) {
          return (
            <Text
              key={`terms-subheading-${index}`}
              style={pdfSectionStyles.termsSubheading}
            >
              {block.text}
            </Text>
          );
        }

        if (block.type === "list" && block.items) {
          return (
            <View key={`terms-list-${index}`}>
              {block.items.map((item, itemIndex) => (
                <View
                  key={`terms-list-item-${index}-${itemIndex}`}
                  style={pdfSectionStyles.termsListItem}
                >
                  <Text style={pdfSectionStyles.bullet}>•</Text>
                  <Text style={pdfSectionStyles.bulletText}>{item}</Text>
                </View>
              ))}
            </View>
          );
        }

        return (
          <Text key={`terms-paragraph-${index}`} style={pdfSectionStyles.termsParagraph}>
            {block.text}
          </Text>
        );
      })}
    </View>
  );
}

export function formatPdfDate(value: string) {
  if (!value) {
    return "TBD";
  }

  return formatDate(value);
}

export function formatPdfDateTime(value: string) {
  if (!value) {
    return "TBD";
  }

  return formatDateTime(value);
}
