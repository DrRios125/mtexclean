import "client-only";

import { proposalPricingService } from "@/lib/services/proposal-pricing-service";
import type { Proposal, ProposalAddOn, ProposalVersion } from "@/lib/types/entities";
import { hasMeaningfulScopeContent } from "@/lib/utils/proposal-storage";

export interface ProposalPdfReadinessItem {
  id: string;
  label: string;
  satisfied: boolean;
  detail?: string;
}

export interface ProposalPdfReadinessResult {
  isReady: boolean;
  checklist: ProposalPdfReadinessItem[];
}

export const proposalPdfReadinessService = {
  validate(params: {
    proposal: Proposal | null;
    version: ProposalVersion | null;
    addOns: ProposalAddOn[];
  }): ProposalPdfReadinessResult {
    const pricingSummary = params.version
      ? proposalPricingService.buildSummary({
          basePrice: params.version.basePrice,
          oneTimePrice: params.version.oneTimePrice,
          startupFee: params.version.startupFee,
          consumablesCharge: params.version.consumablesCharge,
          addOns: params.addOns,
          discountType: params.version.discountType,
          discountValue: params.version.discountValue,
          taxEnabled: params.version.taxEnabled,
          taxRate: params.version.taxRate,
        })
      : null;
    const hasPricing = pricingSummary
      ? pricingSummary.monthlyTotal > 0 ||
        pricingSummary.oneTimeTotal > 0 ||
        pricingSummary.clientVisibleAddOnTotal > 0
      : false;
    const checklist: ProposalPdfReadinessItem[] = [
      {
        id: "proposal-exists",
        label: "Proposal exists",
        satisfied: Boolean(params.proposal),
      },
      {
        id: "current-version",
        label: "Proposal has a current version",
        satisfied: Boolean(params.proposal?.currentVersionId),
      },
      {
        id: "type",
        label: "Proposal type selected",
        satisfied: Boolean(params.version?.templateType),
      },
      {
        id: "length",
        label: "Proposal length selected",
        satisfied: Boolean(params.version?.proposalLengthType),
      },
      {
        id: "pricing",
        label: "Client-facing pricing exists",
        satisfied: hasPricing,
      },
      {
        id: "scope",
        label: "Scope content exists",
        satisfied: params.version ? hasMeaningfulScopeContent(params.version) : false,
      },
      {
        id: "terms",
        label: "Terms snapshot exists",
        satisfied: Boolean(
          params.version?.termsTitleSnapshot.trim() &&
            params.version?.termsBodySnapshot.trim(),
        ),
      },
      {
        id: "expiration",
        label: "Expiration date exists",
        satisfied: Boolean(params.version?.expirationDate),
      },
    ];

    return {
      isReady: checklist.every((item) => item.satisfied),
      checklist,
    };
  },
};
