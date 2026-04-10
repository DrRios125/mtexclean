import "client-only";

import type { WalkthroughArea, WalkthroughPricingDraft } from "@/lib/types/entities";
import { hasMeaningfulAreaEntry } from "@/lib/utils/walkthrough-storage";

export interface ReadinessItem {
  id: string;
  label: string;
  satisfied: boolean;
}

export interface WalkthroughReadinessResult {
  isReady: boolean;
  checklist: ReadinessItem[];
}

function hasPricingValue(pricingDraft: WalkthroughPricingDraft) {
  return (
    pricingDraft.recurringMonthlyPrice !== null ||
    pricingDraft.oneTimeDeepCleanPrice !== null ||
    pricingDraft.startupFee !== null ||
    pricingDraft.consumablesCharge !== null ||
    pricingDraft.addOns.some((addOn) => addOn.amount !== null)
  );
}

export const walkthroughReadinessService = {
  evaluate(input: {
    clientId: string;
    locationId: string;
    conditionOverall: string;
    frequencyType: string;
    frequencyCustom: string;
    generalNotes: string;
    areas: WalkthroughArea[];
    pricingDraft: WalkthroughPricingDraft;
  }): WalkthroughReadinessResult {
    const checklist: ReadinessItem[] = [
      {
        id: "client",
        label: "Client selected",
        satisfied: input.clientId.trim().length > 0,
      },
      {
        id: "location",
        label: "Location selected",
        satisfied: input.locationId.trim().length > 0,
      },
      {
        id: "condition",
        label: "Overall condition captured",
        satisfied: input.conditionOverall.trim().length > 0,
      },
      {
        id: "frequency",
        label: "Cleaning frequency selected",
        satisfied:
          input.frequencyType.trim().length > 0 &&
          (input.frequencyType !== "Custom" ||
            input.frequencyCustom.trim().length > 0),
      },
      {
        id: "pricing",
        label: "At least one pricing value entered",
        satisfied: hasPricingValue(input.pricingDraft),
      },
      {
        id: "scope",
        label: "Area details or general walkthrough notes captured",
        satisfied:
          hasMeaningfulAreaEntry(input.areas) ||
          input.generalNotes.trim().length > 0,
      },
    ];

    return {
      isReady: checklist.every((item) => item.satisfied),
      checklist,
    };
  },
};
