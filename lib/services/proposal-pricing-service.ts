import "client-only";

import type { DiscountType, ProposalAddOn, ProposalPricingSummary } from "@/lib/types/entities";

interface ProposalPricingInput {
  basePrice: number | null;
  oneTimePrice: number | null;
  startupFee: number | null;
  consumablesCharge: number | null;
  addOns: ProposalAddOn[];
  discountType: DiscountType;
  discountValue: number | null;
  taxEnabled: boolean;
  taxRate: number | null;
}

function toNumber(value: number | null | undefined) {
  return value ?? 0;
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

function getLineTotal(addOn: ProposalAddOn) {
  return toNumber(addOn.amount) * (addOn.quantity ?? 1);
}

function isMonthlyAddOn(addOn: ProposalAddOn) {
  const unit = addOn.unit.toLowerCase();
  return unit.includes("month") || unit === "mo" || unit === "monthly";
}

export const proposalPricingService = {
  buildSummary(input: ProposalPricingInput): ProposalPricingSummary {
    const visibleAddOns = input.addOns.filter((addOn) => addOn.includedInClientView);
    const monthlyAddOnTotal = visibleAddOns
      .filter(isMonthlyAddOn)
      .reduce((sum, addOn) => sum + getLineTotal(addOn), 0);
    const oneTimeAddOnTotal = visibleAddOns
      .filter((addOn) => !isMonthlyAddOn(addOn))
      .reduce((sum, addOn) => sum + getLineTotal(addOn), 0);
    const addOnsTotal = input.addOns.reduce((sum, addOn) => sum + getLineTotal(addOn), 0);
    const clientVisibleAddOnTotal = monthlyAddOnTotal + oneTimeAddOnTotal;
    const recurringBase = toNumber(input.basePrice);
    const oneTimeBase = toNumber(input.oneTimePrice);
    const startupFee = toNumber(input.startupFee);
    const consumablesCharge = toNumber(input.consumablesCharge);
    const monthlySubtotal = recurringBase + consumablesCharge + monthlyAddOnTotal;
    const oneTimeSubtotal = oneTimeBase + startupFee + oneTimeAddOnTotal;
    const subtotal = monthlySubtotal + oneTimeSubtotal;
    const rawDiscount =
      input.discountType === "percent"
        ? subtotal * (toNumber(input.discountValue) / 100)
        : toNumber(input.discountValue);
    const discountAmount = Math.min(subtotal, rawDiscount);
    const monthlyShare = subtotal > 0 ? monthlySubtotal / subtotal : 0;
    const discountAllocatedToMonthly = Number((discountAmount * monthlyShare).toFixed(2));
    const discountAllocatedToOneTime = Number(
      (discountAmount - discountAllocatedToMonthly).toFixed(2),
    );
    const discountedMonthly = Math.max(0, monthlySubtotal - discountAllocatedToMonthly);
    const discountedOneTime = Math.max(0, oneTimeSubtotal - discountAllocatedToOneTime);
    const discountedSubtotal = discountedMonthly + discountedOneTime;
    const taxAmount =
      input.taxEnabled && input.taxRate
        ? discountedSubtotal * (input.taxRate / 100)
        : 0;
    const taxAllocatedToMonthly = Number((taxAmount * monthlyShare).toFixed(2));
    const taxAllocatedToOneTime = Number(
      (taxAmount - taxAllocatedToMonthly).toFixed(2),
    );
    const monthlyTotal = Number((discountedMonthly + taxAllocatedToMonthly).toFixed(2));
    const oneTimeTotal = Number((discountedOneTime + taxAllocatedToOneTime).toFixed(2));
    const grandTotal = Number((monthlyTotal + oneTimeTotal).toFixed(2));

    let totalSnapshot = "No pricing entered";

    if (monthlyTotal > 0 && oneTimeTotal > 0) {
      totalSnapshot = `${formatCurrency(monthlyTotal)}/mo + ${formatCurrency(oneTimeTotal)} one-time`;
    } else if (monthlyTotal > 0) {
      totalSnapshot = `${formatCurrency(monthlyTotal)}/mo`;
    } else if (oneTimeTotal > 0) {
      totalSnapshot = formatCurrency(oneTimeTotal);
    }

    return {
      recurringBase,
      oneTimeBase,
      startupFee,
      consumablesCharge,
      monthlyAddOnTotal,
      oneTimeAddOnTotal,
      addOnsTotal,
      clientVisibleAddOnTotal,
      monthlySubtotal,
      oneTimeSubtotal,
      subtotal,
      discountAmount: Number(discountAmount.toFixed(2)),
      discountAllocatedToMonthly,
      discountAllocatedToOneTime,
      taxAmount: Number(taxAmount.toFixed(2)),
      taxAllocatedToMonthly,
      taxAllocatedToOneTime,
      monthlyTotal,
      oneTimeTotal,
      grandTotal,
      totalSnapshot,
    };
  },
};
