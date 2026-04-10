import type {
  ProposalLengthType,
  ProposalPricingSummary,
  ProposalStatus,
  ProposalTemplateType,
  ProposalVersionSourceSnapshot,
} from "@/lib/types/entities";

export interface ProposalPdfAssets {
  logoUrl: string | null;
  markUrl: string | null;
  coverImageUrl: string | null;
  introImageUrl: string | null;
  sectionImageUrl: string | null;
}

export interface ProposalPdfPartySummary {
  companyName: string;
  contactName: string;
  contactTitle: string;
  email: string;
  phone: string;
}

export interface ProposalPdfLocationSummary {
  serviceAddress: string;
  billingAddress: string;
  buildingType: string;
  squareFootageLabel: string;
}

export interface ProposalPdfScopeSection {
  title: string;
  bullets: string[];
}

export interface ProposalPdfPricingLine {
  label: string;
  amount: number;
  cadence: "monthly" | "one-time";
  variant?: "standard" | "accent" | "deduction";
  note?: string;
}

export interface ProposalPdfAddOnLine {
  label: string;
  description: string;
  quantity: number | null;
  unit: string;
  total: number;
  cadence: "monthly" | "one-time";
}

export interface ProposalPdfTermsBlock {
  type: "heading" | "subheading" | "paragraph" | "list";
  text?: string;
  items?: string[];
}

export interface ProposalPdfSignatureSummary {
  signerName: string;
  signerEmail: string;
  signerTitle: string;
  signedAt: string;
  signatureImageUrl: string | null;
  signatureDataUrl?: string | null;
  signatureImageBytes?: Uint8Array | null;
  signatureStrokes?: unknown[] | null;
}

export interface ProposalPdfClosingApprovalData {
  clientName: string;
  contactName?: string;
  contactTitle?: string;
  issueDate: string | Date;
  approvalDate?: string | Date;
  signatureDataUrl?: string | null;
  signatureImageBytes?: Uint8Array | null;
  signatureStrokes?: unknown[] | null;
  signatureImageUrl?: string | null;
}

export type ProposalPdfLineItemCategory =
  | "recurring"
  | "one-time"
  | "discount"
  | "tax"
  | "addon";

export interface ProposalPdfPricingBreakdownLineItem {
  description: string;
  quantity?: number | string;
  unitLabel?: string;
  unitPrice?: number;
  amount: number;
  category?: ProposalPdfLineItemCategory;
}

export interface ProposalPdfAppendixData {
  companyName: string;
  proposalNumber: string;
  issueDate: string;
  approvalDate?: string;
  clientName: string;
  contactName: string;
  contactTitle: string;
  siteName: string;
  siteAddress: string;
  frequency: string;
  scopeSummary: string;
  scopeHighlights: string[];
  lineItems: ProposalPdfPricingBreakdownLineItem[];
  monthlyTotal: number;
  oneTimeTotal: number;
  tax: number;
  grandTotal: number;
  notes: string;
  approvalSentence: string;
  signature: ProposalPdfSignatureSummary | null;
}

export interface ProposalPdfDocumentModel {
  assets: ProposalPdfAssets;
  sourceSnapshot: ProposalVersionSourceSnapshot;
  branding: {
    companyName: string;
    coverHeadline: string;
    introNote: string;
    guarantees: string[];
    footerText: string;
    primaryColor: string;
    secondaryColor: string;
  };
  proposal: {
    proposalId: string;
    proposalNumber: string;
    versionNumber: number;
    versionLabel: string;
    status: ProposalStatus;
    templateType: ProposalTemplateType | "";
    proposalLengthType: ProposalLengthType | "";
    title: string;
    serviceType: string;
    frequencyLabel: string;
    startDate: string;
    expirationDate: string;
    generatedAt: string;
    isHistoricalVersion: boolean;
    isLockedVersion: boolean;
    artifactType: "unsigned" | "signed";
  };
  preparedFor: ProposalPdfPartySummary;
  preparedBy: {
    name: string;
    email: string;
    role: string;
  };
  clientSummary: {
    currentCleaningProvider: string;
    referredBy: string;
  };
  locationSummary: ProposalPdfLocationSummary;
  scope: {
    summary: string;
    sections: ProposalPdfScopeSection[];
  };
  pricing: {
    summary: ProposalPricingSummary;
    lines: ProposalPdfPricingLine[];
    addOns: ProposalPdfAddOnLine[];
    notes: string[];
    grandTotalLabel: string;
  };
  serviceStatement: string;
  terms: {
    title: string;
    blocks: ProposalPdfTermsBlock[];
  };
  approval: {
    heading: string;
    body: string;
    placeholders: string[];
    status: "placeholder" | "signed";
    signature: ProposalPdfSignatureSummary | null;
  };
  appendix?: ProposalPdfAppendixData;
  metadata: {
    title: string;
    author: string;
    subject: string;
    keywords: string[];
  };
}
