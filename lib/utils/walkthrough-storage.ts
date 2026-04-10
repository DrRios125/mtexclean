import type {
  PricingAssistantSnapshot,
  Walkthrough,
  WalkthroughArea,
  WalkthroughPricingDraft,
} from "@/lib/types/entities";
import { safeJsonParse } from "@/lib/utils/json";
import {
  createEmptyPricingAssistantSnapshot,
  createEmptyPricingDraft,
} from "@/lib/utils/walkthroughs";

export function parseWalkthroughPricingDraft(walkthrough: Walkthrough) {
  return safeJsonParse<WalkthroughPricingDraft>(
    walkthrough.pricingDraftJson,
    createEmptyPricingDraft(),
  );
}

export function parseWalkthroughAssistantSnapshot(walkthrough: Walkthrough) {
  return safeJsonParse<PricingAssistantSnapshot>(
    walkthrough.pricingAssistantJson,
    createEmptyPricingAssistantSnapshot(),
  );
}

export function hasMeaningfulAreaEntry(areas: WalkthroughArea[]) {
  return areas.some((area) => {
    return (
      (area.count ?? 0) > 0 ||
      area.floorType.trim().length > 0 ||
      area.notes.trim().length > 0
    );
  });
}
