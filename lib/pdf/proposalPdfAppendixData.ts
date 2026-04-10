import type {
  ProposalPdfAppendixData,
  ProposalPdfDocumentModel,
  ProposalPdfPricingBreakdownLineItem,
} from "@/lib/pdf/pdfTypes";

function buildDerivedSiteName(model: ProposalPdfDocumentModel) {
  const buildingType = model.locationSummary.buildingType.trim();

  if (buildingType) {
    return `${buildingType} Site`;
  }

  if (model.preparedFor.companyName.trim()) {
    return `${model.preparedFor.companyName.trim()} Location`;
  }

  return "Service Location";
}

function buildLegacyLineItems(
  model: ProposalPdfDocumentModel,
): ProposalPdfPricingBreakdownLineItem[] {
  const baseLines = model.pricing.lines.map((line) => ({
    description: line.label,
    quantity:
      line.cadence === "monthly" ? model.proposal.frequencyLabel || "Monthly" : "One-time",
    unitPrice:
      line.variant === "deduction" ? undefined : Math.abs(line.amount),
    amount: line.variant === "deduction" ? -Math.abs(line.amount) : line.amount,
    category:
      line.variant === "deduction"
        ? ("discount" as const)
        : line.label.toLowerCase() === "tax"
          ? ("tax" as const)
          : line.cadence === "monthly"
            ? ("recurring" as const)
            : ("one-time" as const),
  }));
  const addOnLines = model.pricing.addOns.map((addOn) => ({
    description: addOn.label,
    quantity: addOn.quantity ?? undefined,
    unitLabel: addOn.unit,
    unitPrice: addOn.quantity ? addOn.total / addOn.quantity : addOn.total,
    amount: addOn.total,
    category: "addon" as const,
  }));

  return [...baseLines, ...addOnLines];
}

export function getProposalPdfAppendixData(
  model: ProposalPdfDocumentModel,
): ProposalPdfAppendixData {
  if (model.appendix) {
    return {
      ...model.appendix,
      approvalDate:
        model.appendix.approvalDate ?? model.approval.signature?.signedAt ?? undefined,
      signature: model.appendix.signature ?? model.approval.signature,
    };
  }

  return {
    companyName: model.branding.companyName,
    proposalNumber: model.proposal.proposalNumber,
    issueDate: model.proposal.generatedAt,
    approvalDate: model.approval.signature?.signedAt ?? undefined,
    clientName: model.preparedFor.companyName,
    contactName: model.preparedFor.contactName,
    contactTitle: model.preparedFor.contactTitle,
    siteName: buildDerivedSiteName(model),
    siteAddress: model.locationSummary.serviceAddress,
    frequency: model.proposal.frequencyLabel,
    scopeSummary: model.scope.summary,
    scopeHighlights: model.scope.sections.flatMap((section) => section.bullets),
    lineItems: buildLegacyLineItems(model),
    monthlyTotal: model.pricing.summary.monthlyTotal,
    oneTimeTotal: model.pricing.summary.oneTimeTotal,
    tax: model.pricing.summary.taxAmount,
    grandTotal: model.pricing.summary.grandTotal,
    notes: model.pricing.notes.join("\n\n"),
    approvalSentence: model.approval.body,
    signature: model.approval.signature,
  };
}
