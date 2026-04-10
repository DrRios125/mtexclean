import type {
  PricingAssistantSnapshot,
  WalkthroughAreaType,
  WalkthroughCondition,
  WalkthroughFrequency,
  WalkthroughPricingAddOn,
  WalkthroughPricingDraft,
} from "@/lib/types/entities";
import { createId } from "@/lib/utils/id";
import { safeJsonStringify } from "@/lib/utils/json";

export const walkthroughStatuses = ["Draft", "Ready for Proposal"] as const;

export const walkthroughConditions: WalkthroughCondition[] = [
  "Light",
  "Medium",
  "Heavy",
];

export const walkthroughFrequencyOptions: WalkthroughFrequency[] = [
  "1x Weekly",
  "2x Weekly",
  "3x Weekly",
  "5x Weekly",
  "Daily",
  "Weekly",
  "Biweekly",
  "Monthly",
  "Custom",
];

export const defaultWalkthroughAreaTypes: WalkthroughAreaType[] = [
  "Offices",
  "Restrooms",
  "Breakrooms",
  "Warehouse",
  "Lobby",
  "Other",
];

export const defaultAddOnCatalog = [
  "Floor Scrubbing",
  "Carpet Cleaning",
  "Window Cleaning",
  "Deep Clean",
  "Post Construction",
  "Consumables",
  "Pressure Washing",
  "Disinfection",
  "Other",
] as const;

export function createEmptyPricingDraft(): WalkthroughPricingDraft {
  return {
    recurringMonthlyPrice: null,
    oneTimeDeepCleanPrice: null,
    startupFee: null,
    consumablesCharge: null,
    addOns: [],
    discountType: "fixed",
    discountValue: null,
    discountReason: "",
    taxEnabled: false,
    taxRate: null,
  };
}

export function createEmptyPricingAssistantSnapshot(): PricingAssistantSnapshot {
  return {
    matchedTemplateIds: [],
    matchedTemplateSummaries: [],
    specialtyConditions: [],
    estimatedLaborHours: null,
    targetMargin: null,
    recommendedRangeMin: null,
    recommendedRangeMax: null,
    suggestionNotes: [],
  };
}

export function createDefaultAddOn(type = "Other"): WalkthroughPricingAddOn {
  return {
    id: createId("addon"),
    type,
    label: type,
    description: "",
    amount: null,
    quantity: 1,
    unit: "job",
    includeInClientView: true,
  };
}

export function serializePricingDraft(value: WalkthroughPricingDraft) {
  return safeJsonStringify(value);
}

export function serializePricingAssistantSnapshot(
  value: PricingAssistantSnapshot,
) {
  return safeJsonStringify(value);
}
