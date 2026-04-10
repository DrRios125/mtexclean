import "client-only";

import type {
  PricingAssistantSnapshot,
  WalkthroughPricingAddOn,
  WalkthroughPricingDraft,
} from "@/lib/types/entities";

export interface ManualQuoteSummary {
  recurringBase: number;
  oneTimeBase: number;
  startupFee: number;
  consumablesCharge: number;
  addOnTotal: number;
  clientVisibleAddOnTotal: number;
  subtotal: number;
  discountAmount: number;
  discountedSubtotal: number;
  taxAmount: number;
  grandTotal: number;
  likelyMarginPercent: number | null;
  marginWarning: boolean;
  priceSnapshot: string;
}

function toCurrencyNumber(value: number | null | undefined) {
  return value ?? 0;
}

function getAddOnLineTotal(addOn: WalkthroughPricingAddOn) {
  return toCurrencyNumber(addOn.amount) * (addOn.quantity ?? 1);
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

export const manualQuoteService = {
  buildSummary(
    pricingDraft: WalkthroughPricingDraft,
    assistantSnapshot?: PricingAssistantSnapshot,
  ): ManualQuoteSummary {
    const recurringBase = toCurrencyNumber(pricingDraft.recurringMonthlyPrice);
    const oneTimeBase = toCurrencyNumber(pricingDraft.oneTimeDeepCleanPrice);
    const startupFee = toCurrencyNumber(pricingDraft.startupFee);
    const consumablesCharge = toCurrencyNumber(pricingDraft.consumablesCharge);
    const addOnTotal = pricingDraft.addOns.reduce((sum, addOn) => {
      return sum + getAddOnLineTotal(addOn);
    }, 0);
    const clientVisibleAddOnTotal = pricingDraft.addOns
      .filter((addOn) => addOn.includeInClientView)
      .reduce((sum, addOn) => sum + getAddOnLineTotal(addOn), 0);

    const subtotal =
      recurringBase +
      oneTimeBase +
      startupFee +
      consumablesCharge +
      clientVisibleAddOnTotal;

    const rawDiscountAmount =
      pricingDraft.discountType === "percent"
        ? subtotal * (toCurrencyNumber(pricingDraft.discountValue) / 100)
        : toCurrencyNumber(pricingDraft.discountValue);

    const discountAmount = Math.min(subtotal, rawDiscountAmount);
    const discountedSubtotal = Math.max(0, subtotal - discountAmount);
    const taxAmount =
      pricingDraft.taxEnabled && pricingDraft.taxRate
        ? discountedSubtotal * (pricingDraft.taxRate / 100)
        : 0;
    const grandTotal = discountedSubtotal + taxAmount;

    const revenueBasis = recurringBase || grandTotal || subtotal;
    const likelyMarginPercent =
      assistantSnapshot?.estimatedLaborHours && revenueBasis > 0
        ? Number(
            (
              ((revenueBasis - assistantSnapshot.estimatedLaborHours * 42) /
                revenueBasis) *
              100
            ).toFixed(1),
          )
        : null;

    const marginWarning =
      likelyMarginPercent !== null &&
      assistantSnapshot?.targetMargin !== null &&
      assistantSnapshot?.targetMargin !== undefined
        ? likelyMarginPercent < assistantSnapshot.targetMargin
        : false;

    let priceSnapshot = "No pricing entered";

    if (recurringBase > 0) {
      priceSnapshot = `${formatCurrency(recurringBase)}/mo`;
    } else if (oneTimeBase > 0 || startupFee > 0 || consumablesCharge > 0) {
      priceSnapshot = formatCurrency(grandTotal);
    }

    return {
      recurringBase,
      oneTimeBase,
      startupFee,
      consumablesCharge,
      addOnTotal,
      clientVisibleAddOnTotal,
      subtotal,
      discountAmount,
      discountedSubtotal,
      taxAmount,
      grandTotal,
      likelyMarginPercent,
      marginWarning,
      priceSnapshot,
    };
  },
};
