import { z } from "zod";

import type {
  PricingAssistantSnapshot,
  WalkthroughPricingDraft,
} from "@/lib/types/entities";
import {
  createEmptyPricingAssistantSnapshot,
  createEmptyPricingDraft,
  defaultWalkthroughAreaTypes,
  walkthroughConditions,
  walkthroughFrequencyOptions,
  walkthroughStatuses,
} from "@/lib/utils/walkthroughs";

const optionalNumericString = z
  .string()
  .trim()
  .refine((value) => value.length === 0 || Number.isFinite(Number(value)), {
    message: "Enter a valid number.",
  });

export const walkthroughAreaFormSchema = z.object({
  id: z.string(),
  areaType: z.enum(defaultWalkthroughAreaTypes),
  count: optionalNumericString,
  floorType: z.string().trim(),
  notes: z.string().trim(),
});

export const walkthroughAddOnFormSchema = z.object({
  id: z.string(),
  type: z.string().trim().min(1, "Choose an add-on type."),
  label: z.string().trim().min(1, "Label is required."),
  description: z.string().trim(),
  amount: optionalNumericString,
  quantity: optionalNumericString,
  unit: z.string().trim(),
  includeInClientView: z.boolean(),
});

export const walkthroughFormSchema = z.object({
  id: z.string().optional(),
  clientId: z.string().trim().min(1, "Choose a client."),
  locationId: z.string().trim().min(1, "Choose a location."),
  status: z.enum(walkthroughStatuses),
  proposalDraftId: z.string().trim(),
  conditionOverall: z.union([z.enum(walkthroughConditions), z.literal("")]),
  buildingType: z.string().trim(),
  squareFootage: optionalNumericString,
  currentCleaningProvider: z.string().trim(),
  referredBy: z.string().trim(),
  frequencyType: z.union([z.enum(walkthroughFrequencyOptions), z.literal("")]),
  frequencyCustom: z.string().trim(),
  generalNotes: z.string().trim(),
  internalNotes: z.string().trim(),
  clientFacingNotes: z.string().trim(),
  pricingNotes: z.string().trim(),
  recurringMonthlyPrice: optionalNumericString,
  oneTimeDeepCleanPrice: optionalNumericString,
  startupFee: optionalNumericString,
  consumablesCharge: optionalNumericString,
  discountType: z.enum(["fixed", "percent"]),
  discountValue: optionalNumericString,
  discountReason: z.string().trim(),
  taxEnabled: z.boolean(),
  taxRate: optionalNumericString,
  areas: z.array(walkthroughAreaFormSchema).min(1),
  addOns: z.array(walkthroughAddOnFormSchema),
});

export type WalkthroughAreaFormValues = z.infer<typeof walkthroughAreaFormSchema>;
export type WalkthroughAddOnFormValues = z.infer<typeof walkthroughAddOnFormSchema>;
export type WalkthroughFormValues = z.infer<typeof walkthroughFormSchema>;

export function parseNumericInput(value: string) {
  return value.trim().length > 0 ? Number(value) : null;
}

export function createEmptyWalkthroughFormValues(): WalkthroughFormValues {
  return {
    clientId: "",
    locationId: "",
    status: "Draft",
    proposalDraftId: "",
    conditionOverall: "",
    buildingType: "",
    squareFootage: "",
    currentCleaningProvider: "",
    referredBy: "",
    frequencyType: "",
    frequencyCustom: "",
    generalNotes: "",
    internalNotes: "",
    clientFacingNotes: "",
    pricingNotes: "",
    recurringMonthlyPrice: "",
    oneTimeDeepCleanPrice: "",
    startupFee: "",
    consumablesCharge: "",
    discountType: "fixed",
    discountValue: "",
    discountReason: "",
    taxEnabled: false,
    taxRate: "",
    areas: defaultWalkthroughAreaTypes.map((areaType, index) => ({
      id: `seed-area-${areaType}-${index}`,
      areaType,
      count: "",
      floorType: "",
      notes: "",
    })),
    addOns: [],
  };
}

export function normalizePricingDraftFromForm(
  values: WalkthroughFormValues,
): WalkthroughPricingDraft {
  const draft = createEmptyPricingDraft();

  return {
    ...draft,
    recurringMonthlyPrice: parseNumericInput(values.recurringMonthlyPrice),
    oneTimeDeepCleanPrice: parseNumericInput(values.oneTimeDeepCleanPrice),
    startupFee: parseNumericInput(values.startupFee),
    consumablesCharge: parseNumericInput(values.consumablesCharge),
    addOns: values.addOns.map((addOn) => ({
      ...addOn,
      amount: parseNumericInput(addOn.amount),
      quantity: parseNumericInput(addOn.quantity),
      unit: addOn.unit.trim(),
    })),
    discountType: values.discountType,
    discountValue: parseNumericInput(values.discountValue),
    discountReason: values.discountReason.trim(),
    taxEnabled: values.taxEnabled,
    taxRate: parseNumericInput(values.taxRate),
  };
}

export function emptyAssistantSnapshot(): PricingAssistantSnapshot {
  return createEmptyPricingAssistantSnapshot();
}
