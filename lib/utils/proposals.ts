import type {
  ProposalBrandSnapshot,
  ProposalPreviewSnapshot,
  ProposalPreparedBySnapshot,
  ProposalVersionSourceSnapshot,
  ProposalDraftSnapshot,
  ProposalLengthType,
  ProposalScopeSection,
  ProposalStatus,
  ProposalTemplateType,
  TermsTemplateType,
  WalkthroughFrequency,
} from "@/lib/types/entities";
import { nowIso } from "@/lib/utils/dates";
import { createId } from "@/lib/utils/id";
import { safeJsonStringify } from "@/lib/utils/json";

export const proposalStatuses: ProposalStatus[] = [
  "Draft",
  "Sent",
  "Signed",
  "Scheduled",
  "Lost",
];

export const proposalTemplateTypes: ProposalTemplateType[] = [
  "Recurring Janitorial",
  "One-Time Specialty",
  "Post-Construction",
  "Specialty / Custom",
];

export const proposalLengthTypes: ProposalLengthType[] = [
  "Short Proposal",
  "Full Proposal",
];

export const termsTemplateTypes: TermsTemplateType[] = [
  "recurring",
  "one-time/project",
];

export function createProposalScopeSection(
  title: string,
  bullets: string[] = [],
): ProposalScopeSection {
  return {
    id: createId("scope-section"),
    title,
    bullets,
  };
}

export function createEmptyProposalDraftSnapshot(): ProposalDraftSnapshot {
  return {
    selectedServiceLibraryIds: [],
    scopeGenerationNotes: [],
    sourceWalkthroughStatus: "",
    generatedAt: nowIso(),
  };
}

export function createEmptyProposalPreparedBySnapshot(): ProposalPreparedBySnapshot {
  return {
    name: "",
    email: "",
    role: "",
  };
}

export function createEmptyProposalBrandSnapshot(): ProposalBrandSnapshot {
  return {
    companyName: "M-Tex Cleaning",
    logoRef: "",
    footerText: "Prepared in the field by M-Tex Cleaning.",
    senderEmail: "proposals@mtexcleaning.local",
    brandColors: {
      primary: "#0F5C5B",
      secondary: "#D9C29A",
    },
    proposalDefaults: {
      coverHeadline: "Premium Facility Care",
      introNote:
        "Premium commercial cleaning proposals prepared from field-ready proposal snapshots.",
      guarantees: [
        "Detailed site-specific scope planning",
        "Transparent service pricing",
        "Future approval workflow placeholder",
      ],
    },
  };
}

export function createEmptyProposalVersionSourceSnapshot(): ProposalVersionSourceSnapshot {
  return {
    capturedAt: "",
    proposalId: "",
    proposalNumber: "",
    client: null,
    contacts: [],
    location: null,
    walkthrough: null,
    brand: createEmptyProposalBrandSnapshot(),
    preparedBy: createEmptyProposalPreparedBySnapshot(),
  };
}

export function serializeProposalVersionSourceSnapshot(
  value: ProposalVersionSourceSnapshot,
) {
  return safeJsonStringify(value);
}

export function createEmptyProposalPreviewSnapshot(): ProposalPreviewSnapshot {
  return {
    generatedAt: "",
    proposalLengthType: "",
    versionUpdatedAt: "",
    payloadHash: "",
  };
}

export function serializeProposalPreviewSnapshot(value: ProposalPreviewSnapshot) {
  return safeJsonStringify(value);
}

export function serializeProposalScopeSections(value: ProposalScopeSection[]) {
  return safeJsonStringify(value);
}

export function serializeProposalDraftSnapshot(value: ProposalDraftSnapshot) {
  return safeJsonStringify(value);
}

export function createDefaultExpirationDate() {
  const date = new Date();
  date.setDate(date.getDate() + 30);

  return date.toISOString().slice(0, 10);
}

export function inferTermsTemplateType(
  templateType: ProposalTemplateType | "",
  frequency: WalkthroughFrequency | "",
) {
  if (
    templateType === "Recurring Janitorial" ||
    frequency === "Daily" ||
    frequency === "Weekly" ||
    frequency === "1x Weekly" ||
    frequency === "2x Weekly" ||
    frequency === "3x Weekly" ||
    frequency === "5x Weekly" ||
    frequency === "Biweekly" ||
    frequency === "Monthly"
  ) {
    return "recurring" satisfies TermsTemplateType;
  }

  return "one-time/project" satisfies TermsTemplateType;
}

export function deriveProposalTemplateType(params: {
  recurringPrice: number | null;
  oneTimePrice: number | null;
  buildingType: string;
}) {
  const buildingType = params.buildingType.toLowerCase();

  if (buildingType.includes("construction")) {
    return "Post-Construction" satisfies ProposalTemplateType;
  }

  if ((params.recurringPrice ?? 0) > 0) {
    return "Recurring Janitorial" satisfies ProposalTemplateType;
  }

  if ((params.oneTimePrice ?? 0) > 0) {
    return "One-Time Specialty" satisfies ProposalTemplateType;
  }

  return "Specialty / Custom" satisfies ProposalTemplateType;
}

export function deriveProposalLengthType(
  templateType: ProposalTemplateType | "",
): ProposalLengthType {
  return templateType === "Recurring Janitorial"
    ? "Full Proposal"
    : "Short Proposal";
}
