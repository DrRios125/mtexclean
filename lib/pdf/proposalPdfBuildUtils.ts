import type {
  Proposal,
  ProposalAddOn,
  ProposalPricingSummary,
  ProposalStatus,
  ProposalVersion,
} from "@/lib/types/entities";
import type {
  ProposalPdfAppendixData,
  ProposalPdfAddOnLine,
  ProposalPdfAssets,
  ProposalPdfDocumentModel,
  ProposalPdfPricingBreakdownLineItem,
  ProposalPdfPricingLine,
  ProposalPdfTermsBlock,
} from "@/lib/pdf/pdfTypes";
import { formatPhone, formatSquareFootage } from "@/lib/utils/formatters";
import { parseProposalScopeSections } from "@/lib/utils/proposal-storage";

function isMonthlyUnit(unit: string) {
  const normalized = unit.trim().toLowerCase();
  return normalized.includes("month") || normalized === "mo" || normalized === "monthly";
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
  return isMonthlyUnit(addOn.unit);
}

function buildPricingSummary(input: {
  basePrice: number | null;
  oneTimePrice: number | null;
  startupFee: number | null;
  consumablesCharge: number | null;
  addOns: ProposalAddOn[];
  discountType: ProposalVersion["discountType"];
  discountValue: number | null;
  taxEnabled: boolean;
  taxRate: number | null;
}): ProposalPricingSummary {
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
    input.taxEnabled && input.taxRate ? discountedSubtotal * (input.taxRate / 100) : 0;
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
}

function buildPricingLines(
  version: ProposalVersion,
  addOns: ProposalAddOn[],
  status: ProposalStatus,
) {
  const summary = buildPricingSummary({
    basePrice: version.basePrice,
    oneTimePrice: version.oneTimePrice,
    startupFee: version.startupFee,
    consumablesCharge: version.consumablesCharge,
    addOns,
    discountType: version.discountType,
    discountValue: version.discountValue,
    taxEnabled: version.taxEnabled,
    taxRate: version.taxRate,
  });
  const lines: ProposalPdfPricingLine[] = [];

  if ((version.basePrice ?? 0) > 0) {
    lines.push({
      label: "Recurring service",
      amount: version.basePrice ?? 0,
      cadence: "monthly",
      variant: "standard",
    });
  }

  if ((version.consumablesCharge ?? 0) > 0) {
    lines.push({
      label: "Consumables",
      amount: version.consumablesCharge ?? 0,
      cadence: "monthly",
      variant: "standard",
    });
  }

  if ((version.oneTimePrice ?? 0) > 0) {
    lines.push({
      label: "One-time service",
      amount: version.oneTimePrice ?? 0,
      cadence: "one-time",
      variant: "standard",
    });
  }

  if ((version.startupFee ?? 0) > 0) {
    lines.push({
      label: "Startup / launch",
      amount: version.startupFee ?? 0,
      cadence: "one-time",
      variant: "accent",
    });
  }

  if (summary.discountAmount > 0) {
    lines.push({
      label: "Applied discount",
      amount: summary.discountAmount,
      cadence: summary.discountAllocatedToMonthly > 0 ? "monthly" : "one-time",
      variant: "deduction",
      note: version.discountReason || undefined,
    });
  }

  if (summary.taxAmount > 0) {
    lines.push({
      label: "Tax",
      amount: summary.taxAmount,
      cadence: summary.taxAllocatedToMonthly > 0 ? "monthly" : "one-time",
      variant: "standard",
    });
  }

  const visibleAddOns = addOns.filter((addOn) => addOn.includedInClientView);
  const mappedAddOns: ProposalPdfAddOnLine[] = visibleAddOns.map((addOn) => ({
    label: addOn.label,
    description: addOn.description,
    quantity: addOn.quantity,
    unit: addOn.unit,
    total: (addOn.amount ?? 0) * (addOn.quantity ?? 1),
    cadence: isMonthlyUnit(addOn.unit) ? "monthly" : "one-time",
  }));
  const notes = [
    version.clientNotes.trim(),
    status === "Sent" ? "Prepared for client delivery." : "",
  ].filter(Boolean);

  return {
    summary,
    lines,
    addOns: mappedAddOns,
    notes,
  };
}

function buildSiteName(params: {
  sourceSnapshot: ProposalPdfDocumentModel["sourceSnapshot"];
  preparedForCompanyName: string;
}) {
  const buildingType =
    params.sourceSnapshot.location?.buildingType ||
    params.sourceSnapshot.walkthrough?.buildingType ||
    "";

  if (buildingType.trim()) {
    return `${buildingType.trim()} Site`;
  }

  if (params.preparedForCompanyName.trim()) {
    return `${params.preparedForCompanyName.trim()} Location`;
  }

  return "Service Location";
}

function buildAppendixLineItems(params: {
  version: ProposalVersion;
  addOns: ProposalAddOn[];
  frequencyLabel: string;
  summary: ProposalPricingSummary;
}): ProposalPdfPricingBreakdownLineItem[] {
  const lineItems: ProposalPdfPricingBreakdownLineItem[] = [];
  const recurringLabel =
    params.version.serviceType.trim() ||
    params.version.templateType ||
    "Recurring janitorial";

  if ((params.version.basePrice ?? 0) > 0) {
    lineItems.push({
      description: recurringLabel,
      quantity: params.frequencyLabel,
      unitPrice: params.version.basePrice ?? 0,
      amount: params.version.basePrice ?? 0,
      category: "recurring",
    });
  }

  if ((params.version.consumablesCharge ?? 0) > 0) {
    lineItems.push({
      description: "Consumables",
      quantity: params.frequencyLabel,
      unitPrice: params.version.consumablesCharge ?? 0,
      amount: params.version.consumablesCharge ?? 0,
      category: "recurring",
    });
  }

  if ((params.version.oneTimePrice ?? 0) > 0) {
    lineItems.push({
      description: "One-time service",
      quantity: 1,
      unitLabel: "job",
      unitPrice: params.version.oneTimePrice ?? 0,
      amount: params.version.oneTimePrice ?? 0,
      category: "one-time",
    });
  }

  if ((params.version.startupFee ?? 0) > 0) {
    lineItems.push({
      description: "One-time startup charges",
      quantity: 1,
      unitLabel: "job",
      unitPrice: params.version.startupFee ?? 0,
      amount: params.version.startupFee ?? 0,
      category: "one-time",
    });
  }

  const visibleAddOns = params.addOns.filter((addOn) => addOn.includedInClientView);

  for (const addOn of visibleAddOns) {
    const quantity = addOn.quantity ?? 1;
    const unitPrice = addOn.amount ?? 0;
    lineItems.push({
      description: addOn.label,
      quantity,
      unitLabel: addOn.unit,
      unitPrice,
      amount: unitPrice * quantity,
      category: "addon",
    });
  }

  if (params.summary.discountAmount > 0) {
    lineItems.push({
      description: params.version.discountReason.trim()
        ? `Discount - ${params.version.discountReason.trim()}`
        : "Discount",
      amount: -params.summary.discountAmount,
      category: "discount",
    });
  }

  if (params.summary.taxAmount > 0) {
    lineItems.push({
      description: "Tax",
      amount: params.summary.taxAmount,
      category: "tax",
    });
  }

  return lineItems;
}

function buildAppendixData(params: {
  version: ProposalVersion;
  addOns: ProposalAddOn[];
  sourceSnapshot: ProposalPdfDocumentModel["sourceSnapshot"];
  preparedForCompanyName: string;
  frequencyLabel: string;
  generatedAt: string;
  scopeSummary: string;
  scopeSections: ProposalPdfDocumentModel["scope"]["sections"];
  pricing: ReturnType<typeof buildPricingLines>;
  approvalStatement: string;
  signature?: {
    signerName: string;
    signerEmail: string;
    signerTitle: string;
    signedAt: string;
    signatureImageUrl: string | null;
  } | null;
}): ProposalPdfAppendixData {
  const notes = [
    params.version.clientNotes.trim(),
    params.sourceSnapshot.walkthrough?.clientFacingNotes?.trim() || "",
  ]
    .filter(Boolean)
    .join("\n\n");

  return {
    companyName: params.sourceSnapshot.brand.companyName,
    proposalNumber: params.sourceSnapshot.proposalNumber || params.version.proposalId,
    issueDate: params.generatedAt,
    approvalDate: params.signature?.signedAt ?? undefined,
    clientName: params.preparedForCompanyName || "Client not captured",
    contactName:
      params.sourceSnapshot.contacts.find((contact) => contact.isPrimary)?.name ||
      params.sourceSnapshot.contacts[0]?.name ||
      "",
    contactTitle:
      params.sourceSnapshot.contacts.find((contact) => contact.isPrimary)?.title ||
      params.sourceSnapshot.contacts[0]?.title ||
      "",
    siteName: buildSiteName({
      sourceSnapshot: params.sourceSnapshot,
      preparedForCompanyName: params.preparedForCompanyName,
    }),
    siteAddress:
      params.sourceSnapshot.location?.serviceAddress || "Location not captured",
    frequency: params.frequencyLabel,
    scopeSummary: params.scopeSummary,
    scopeHighlights: params.scopeSections.flatMap((section) => section.bullets),
    lineItems: buildAppendixLineItems({
      version: params.version,
      addOns: params.addOns,
      frequencyLabel: params.frequencyLabel,
      summary: params.pricing.summary,
    }),
    monthlyTotal: params.pricing.summary.monthlyTotal,
    oneTimeTotal: params.pricing.summary.oneTimeTotal,
    tax: params.pricing.summary.taxAmount,
    grandTotal: params.pricing.summary.grandTotal,
    notes,
    approvalSentence: params.approvalStatement,
    signature: params.signature
      ? {
          signerName: params.signature.signerName.trim(),
          signerEmail: params.signature.signerEmail.trim(),
          signerTitle: params.signature.signerTitle.trim(),
          signedAt: params.signature.signedAt,
          signatureImageUrl: params.signature.signatureImageUrl,
          signatureDataUrl: params.signature.signatureImageUrl,
        }
      : null,
  };
}

export function parseTermsBody(body: string): ProposalPdfTermsBlock[] {
  const normalized = body.replace(/\r\n/g, "\n").trim();

  if (!normalized) {
    return [];
  }

  const blocks: ProposalPdfTermsBlock[] = [];

  for (const chunk of normalized
    .split(/\n{2,}/)
    .map((section) => section.trim())
    .filter(Boolean)) {
    const lines = chunk
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      continue;
    }

    const listItems = lines
      .map((line) => {
        const match = line.match(/^(?:[-*•]\s+|\d+\.\s+)(.+)$/);
        return match?.[1]?.trim() ?? null;
      })
      .filter((item): item is string => Boolean(item));

    if (listItems.length === lines.length) {
      blocks.push({
        type: "list",
        items: listItems,
      });
      continue;
    }

    const firstLine = lines[0];
    const rest = lines.slice(1).join(" ").trim();
    const headingCandidate = firstLine.replace(/^#+\s*/, "").trim();
    const looksLikeHeading =
      firstLine.startsWith("#") ||
      (headingCandidate.length <= 80 &&
        headingCandidate === headingCandidate.toUpperCase() &&
        headingCandidate.length >= 6);

    if (looksLikeHeading && rest) {
      blocks.push({
        type: "heading",
        text: headingCandidate,
      });
      blocks.push({
        type: "paragraph",
        text: rest,
      });
      continue;
    }

    if (firstLine.endsWith(":") && rest) {
      blocks.push({
        type: "subheading",
        text: firstLine.slice(0, -1),
      });
      blocks.push({
        type: "paragraph",
        text: rest,
      });
      continue;
    }

    blocks.push({
      type: "paragraph",
      text: lines.join(" "),
    });
  }

  return blocks;
}

export function buildProposalPdfDocumentModel(params: {
  proposal: Proposal;
  version: ProposalVersion;
  addOns: ProposalAddOn[];
  sourceSnapshot: ProposalPdfDocumentModel["sourceSnapshot"];
  assets: ProposalPdfAssets;
  status: ProposalStatus;
  generatedAt: string;
  isHistoricalVersion: boolean;
  approvalStatement: string;
  signature?: {
    signerName: string;
    signerEmail: string;
    signerTitle: string;
    signedAt: string;
    signatureImageUrl: string | null;
  } | null;
}): ProposalPdfDocumentModel {
  const primaryContact =
    params.sourceSnapshot.contacts.find((contact) => contact.isPrimary) ??
    params.sourceSnapshot.contacts[0] ??
    null;
  const frequencyLabel =
    params.version.frequency === "Custom"
      ? params.version.frequencyCustom || "Custom schedule"
      : params.version.frequency || "TBD";
  const pricing = buildPricingLines(params.version, params.addOns, params.status);
  const scopeSections = parseProposalScopeSections(params.version).filter((section) => {
    return (
      section.title.trim().length > 0 ||
      section.bullets.some((bullet) => bullet.trim().length > 0)
    );
  });
  const proposalTitle =
    params.version.serviceType.trim() ||
    params.version.templateType ||
    "Commercial Cleaning Proposal";
  const preparedByName =
    params.sourceSnapshot.preparedBy.name || params.sourceSnapshot.brand.companyName;
  const preparedForCompanyName =
    params.sourceSnapshot.client?.companyName ?? "Client not captured";
  const appendix = buildAppendixData({
    version: params.version,
    addOns: params.addOns,
    sourceSnapshot: params.sourceSnapshot,
    preparedForCompanyName,
    frequencyLabel,
    generatedAt: params.generatedAt,
    scopeSummary: params.version.scopeSummary.trim(),
    scopeSections: scopeSections.map((section) => ({
      title: section.title.trim(),
      bullets: section.bullets.map((bullet) => bullet.trim()).filter(Boolean),
    })),
    pricing,
    approvalStatement: params.approvalStatement,
    signature: params.signature,
  });

  return {
    assets: params.assets,
    sourceSnapshot: params.sourceSnapshot,
    branding: {
      companyName: params.sourceSnapshot.brand.companyName,
      coverHeadline: params.sourceSnapshot.brand.proposalDefaults.coverHeadline,
      introNote: params.sourceSnapshot.brand.proposalDefaults.introNote,
      guarantees: params.sourceSnapshot.brand.proposalDefaults.guarantees,
      footerText: params.sourceSnapshot.brand.footerText,
      primaryColor: params.sourceSnapshot.brand.brandColors.primary,
      secondaryColor: params.sourceSnapshot.brand.brandColors.secondary,
    },
    proposal: {
      proposalId: params.proposal.id,
      proposalNumber: params.proposal.proposalNumber,
      versionNumber: params.version.versionNumber,
      versionLabel: `Version ${params.version.versionNumber}`,
      status: params.status,
      templateType: params.version.templateType,
      proposalLengthType: params.version.proposalLengthType,
      title: proposalTitle,
      serviceType: params.version.serviceType.trim() || params.version.templateType,
      frequencyLabel,
      startDate: params.version.startDate,
      expirationDate: params.version.expirationDate,
      generatedAt: params.generatedAt,
      isHistoricalVersion: params.isHistoricalVersion,
      isLockedVersion: params.version.isLocked,
      artifactType: params.signature ? "signed" : "unsigned",
    },
    preparedFor: {
      companyName: preparedForCompanyName,
      contactName: primaryContact?.name ?? "",
      contactTitle: primaryContact?.title ?? "",
      email: primaryContact?.email ?? "",
      phone: primaryContact?.phone ? formatPhone(primaryContact.phone) : "",
    },
    preparedBy: {
      name: preparedByName,
      email:
        params.sourceSnapshot.preparedBy.email || params.sourceSnapshot.brand.senderEmail,
      role: params.sourceSnapshot.preparedBy.role || "Proposal Team",
    },
    clientSummary: {
      currentCleaningProvider:
        params.sourceSnapshot.client?.currentCleaningProvider || "Not provided",
      referredBy: params.sourceSnapshot.client?.referredBy || "Not provided",
    },
    locationSummary: {
      serviceAddress:
        params.sourceSnapshot.location?.serviceAddress || "Location not captured",
      billingAddress: params.sourceSnapshot.location?.billingAddress || "",
      buildingType:
        params.sourceSnapshot.location?.buildingType ||
        params.sourceSnapshot.walkthrough?.buildingType ||
        "Commercial Facility",
      squareFootageLabel: formatSquareFootage(
        params.sourceSnapshot.location?.squareFootage ??
          params.sourceSnapshot.walkthrough?.squareFootage ??
          null,
      ),
    },
    scope: {
      summary: params.version.scopeSummary.trim(),
      sections: scopeSections.map((section) => ({
        title: section.title.trim(),
        bullets: section.bullets.map((bullet) => bullet.trim()).filter(Boolean),
      })),
    },
    pricing: {
      summary: pricing.summary,
      lines: pricing.lines,
      addOns: pricing.addOns,
      notes: pricing.notes,
      grandTotalLabel: pricing.summary.totalSnapshot,
    },
    serviceStatement:
      "M-Tex Cleaning builds detailed commercial cleaning proposals around visible presentation, dependable follow-through, and site-specific service planning.",
    terms: {
      title: params.version.termsTitleSnapshot.trim() || "Terms & Conditions",
      blocks: parseTermsBody(params.version.termsBodySnapshot),
    },
    approval: {
      heading: params.signature ? "Approved To Proceed" : "Client Approval",
      body: params.approvalStatement,
      placeholders: [
        "Authorized representative signature",
        "Printed name and title",
        "Approval date",
      ],
      status: params.signature ? "signed" : "placeholder",
      signature: params.signature
        ? {
            signerName: params.signature.signerName.trim(),
            signerEmail: params.signature.signerEmail.trim(),
            signerTitle: params.signature.signerTitle.trim(),
            signedAt: params.signature.signedAt,
            signatureImageUrl: params.signature.signatureImageUrl,
            signatureDataUrl: params.signature.signatureImageUrl,
          }
        : null,
    },
    appendix,
    metadata: {
      title: `${params.proposal.proposalNumber} ${proposalTitle}${
        params.signature ? " Signed" : ""
      }`.trim(),
      author: params.sourceSnapshot.brand.companyName,
      subject: `${proposalTitle} for ${params.sourceSnapshot.client?.companyName ?? "client"}`,
      keywords: [
        params.proposal.proposalNumber,
        params.version.proposalLengthType || "Proposal",
        params.signature ? "Signed Proposal" : "Unsigned Proposal",
        params.version.templateType || "Commercial Cleaning",
        params.sourceSnapshot.client?.companyName ?? "M-Tex Cleaning",
      ],
    },
  };
}
