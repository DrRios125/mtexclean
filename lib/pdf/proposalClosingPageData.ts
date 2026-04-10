import { formatProposalDate } from "@/lib/pdf/proposalDateFormatting";
import type {
  ProposalPdfAppendixData,
  ProposalPdfClosingApprovalData,
  ProposalPdfPricingBreakdownLineItem,
} from "@/lib/pdf/pdfTypes";

const DEFAULT_APPROVAL_SENTENCE =
  "By signing below, the client acknowledges review and approval of this proposal and authorizes M-Tex Cleaning to proceed based on the terms, scope, and pricing contained in this proposal.";

const COMMON_DESCRIPTION_MAP = new Map<string, string>([
  ["recurring service", "Recurring Janitorial Service"],
  ["recurring janitorial", "Recurring Janitorial Service"],
  ["startup / launch", "Startup Mobilization"],
  ["applied discount", "Discount"],
  ["one-time service", "One-Time Service"],
]);

function normalizeWhitespace(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function toComparisonKey(value: string) {
  return normalizeWhitespace(value)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .trim();
}

function tokenize(value: string) {
  return Array.from(
    new Set(
      toComparisonKey(value)
        .split(" ")
        .filter((token) => token.length > 2),
    ),
  );
}

function looksDuplicative(a: string, b: string) {
  const aKey = toComparisonKey(a);
  const bKey = toComparisonKey(b);

  if (!aKey || !bKey) {
    return false;
  }

  if (aKey === bKey || aKey.includes(bKey) || bKey.includes(aKey)) {
    return true;
  }

  const aTokens = tokenize(a);
  const bTokens = tokenize(b);
  const overlap = aTokens.filter((token) => bTokens.includes(token)).length;
  const denominator = Math.max(Math.min(aTokens.length, bTokens.length), 1);

  return overlap / denominator >= 0.7;
}

function singularizeKnownCountPhrases(text: string) {
  return text
    .replace(/\b1 custom support areas\b/gi, "1 custom support area")
    .replace(/\b2 custom support area\b/gi, "2 custom support areas")
    .replace(/\b1 restrooms\b/gi, "1 restroom")
    .replace(/\b1 breakrooms\b/gi, "1 breakroom")
    .replace(/\b1 offices\b/gi, "1 office")
    .replace(/\b1 activity zones\b/gi, "1 activity zone")
    .replace(/\b1 zones\b/gi, "1 zone");
}

function formatList(items: string[]) {
  if (items.length === 0) {
    return "";
  }

  if (items.length === 1) {
    return items[0];
  }

  if (items.length === 2) {
    return `${items[0]} and ${items[1]}`;
  }

  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

function includesAny(values: string[], terms: string[]) {
  return values.some((value) => terms.some((term) => value.includes(term)));
}

function normalizeClientFacingSentence(text: string) {
  const cleaned = singularizeKnownCountPhrases(
    normalizeWhitespace(
      text
        .replace(/\b(captured during the walkthrough|captured in the walkthrough)\b/gi, "")
        .replace(
          /\bbased on (?:the )?(?:site )?observations?(?: captured during the walkthrough)?\b/gi,
          "",
        )
        .replace(/\bcustom support areas?\b/gi, "service areas")
        .replace(/\brubber flooring\b/gi, "rubber-floor activity zones")
        .replace(/\bsite observations?\b/gi, "facility needs")
        .replace(/\bprovide cleaning support for\b/gi, "Cleaning support for")
        .replace(/\bwith attention to\b/gi, "focused on")
        .replace(/\bmember-facing\b/gi, "client-facing")
        .replace(/\bstructured around\b/gi, "for")
        .replace(/\bactive facility zones\b/gi, "high-traffic areas")
        .replace(/\bshared-use\b/gi, "shared")
        .replace(/\bday-to-day presentation\b/gi, "day-to-day presentation")
        .replace(/\s+,\s+/g, ", ")
        .replace(/\s+\./g, ".")
        .replace(/\s{2,}/g, " "),
    ),
  );

  if (!cleaned) {
    return "";
  }

  return cleaned.endsWith(".") ? cleaned : `${cleaned}.`;
}

function titleCaseWords(value: string) {
  return value.replace(/\b([a-z])/g, (match) => match.toUpperCase());
}

function normalizeDiscountDescription(description: string) {
  const reason = titleCaseWords(
    normalizeWhitespace(
      description
        .replace(/\bapplied\b/gi, "")
        .replace(/\bdiscount\b/gi, "")
        .replace(/\s*[-/]\s*/g, " ")
        .replace(/\s{2,}/g, " "),
    ),
  )
    .replace(/\bWarehouse Launch Incentive\b/g, "Warehouse Launch Incentive")
    .replace(/\bLaunch Incentive\b/g, "Launch Incentive")
    .trim();

  if (!reason || /^(service|pricing)$/i.test(reason)) {
    return "Discount";
  }

  return `Discount (${reason})`;
}

function normalizeLineItemDescription(item: ProposalPdfPricingBreakdownLineItem) {
  if (item.category === "discount") {
    return normalizeDiscountDescription(item.description);
  }

  const mapped = COMMON_DESCRIPTION_MAP.get(item.description.trim().toLowerCase());

  if (mapped) {
    return mapped;
  }

  const normalized = normalizeWhitespace(item.description)
    .replace(/\bwarehouse launch incentive discount\b/i, "Discount (Warehouse Launch Incentive)")
    .replace(/\bdock vestibule touch-up\b/i, "Dock Vestibule Support");

  return titleCaseWords(normalized);
}

function buildCuratedScopeBullets(data: ProposalPdfAppendixData) {
  const descriptions = data.lineItems.map((item) => item.description.toLowerCase());
  const contentContext = [
    data.siteName,
    data.scopeSummary,
    ...data.scopeHighlights,
    ...data.lineItems.map((item) => item.description),
  ]
    .join(" ")
    .toLowerCase();
  const bullets: string[] = [];
  const hasOffice = includesAny(descriptions, ["office", "conference", "front office"]) || contentContext.includes("office");
  const hasDock = includesAny(descriptions, ["dock"]) || contentContext.includes("dock");
  const hasWarehouse =
    contentContext.includes("warehouse") ||
    contentContext.includes("logistics") ||
    contentContext.includes("distribution");
  const hasRestroom = includesAny(descriptions, ["restroom"]) || contentContext.includes("restroom");
  const hasBreakroom = includesAny(descriptions, ["breakroom"]) || contentContext.includes("breakroom");
  const hasConsumables =
    includesAny(descriptions, ["consumable", "restocking", "supply"]) ||
    contentContext.includes("consumable");
  const hasFloor = includesAny(descriptions, ["floor", "scrub", "burnish"]) || contentContext.includes("floor care");
  const anchorAreas = Array.from(
    new Set(
      [
        hasOffice ? "front office areas" : "",
        hasDock ? "dock vestibules" : "",
        hasWarehouse ? "warehouse transition areas" : "",
      ].filter(Boolean),
    ),
  );

  if (data.frequency.trim() && anchorAreas.length > 0) {
    bullets.push(
      `${data.frequency} cleaning of ${formatList(anchorAreas)} to maintain a consistent professional appearance throughout the facility`,
    );
  } else if (data.frequency.trim()) {
    bullets.push(
      `${data.frequency} cleaning of entry areas, common walkways, and shared workspaces to keep the facility orderly and presentation-ready`,
    );
  }

  if (hasRestroom && hasBreakroom) {
    bullets.push(
      "Restroom and breakroom sanitation with restocking support so shared spaces stay clean, stocked, and ready for every shift",
    );
  } else if (hasRestroom) {
    bullets.push(
      "Restroom cleaning and restocking support to keep fixtures clean, stocked, and odor-controlled for staff and visitors",
    );
  } else if (hasBreakroom) {
    bullets.push(
      "Breakroom cleaning and touchpoint sanitation to keep counters, sinks, and shared appliances ready for daily use",
    );
  }

  if (hasFloor || hasDock || hasWarehouse) {
    bullets.push(
      "Scheduled floor care and high-touch detail in high-traffic lanes and touchpoints to reduce visible buildup and keep the site presentation-ready",
    );
  } else if (hasOffice || hasConsumables) {
    bullets.push(
      "Touchpoint detailing and finish checks across common surfaces to keep client-facing spaces clean, stocked, and consistently ready for use",
    );
  } else {
    bullets.push(
      "Spot-checked finishing touches across shared areas to keep the facility clean, orderly, and ready for staff and visitors",
    );
  }

  return bullets;
}

export function normalizeScopeBullets(
  data: ProposalPdfAppendixData,
  maxBullets = 3,
) {
  const bullets: string[] = [];

  for (const candidate of [
    ...buildCuratedScopeBullets(data),
    ...data.scopeHighlights,
    ...data.scopeSummary.split(/[.;]\s+/),
  ]) {
    const normalized = normalizeClientFacingSentence(candidate);

    if (!normalized || bullets.some((existing) => looksDuplicative(existing, normalized))) {
      continue;
    }

    bullets.push(normalized);

    if (bullets.length >= maxBullets) {
      break;
    }
  }

  return bullets;
}

export function dedupeNotes(
  notes: string,
  scopeBullets: string[],
  maxNotes = 2,
) {
  const uniqueNotes: string[] = [];

  for (const chunk of notes.replace(/\r\n/g, "\n").split(/\n{2,}/)) {
    const normalized = normalizeClientFacingSentence(chunk);

    if (!normalized) {
      continue;
    }

    if (
      uniqueNotes.some((existing) => looksDuplicative(existing, normalized)) ||
      scopeBullets.some((scopeBullet) => looksDuplicative(scopeBullet, normalized))
    ) {
      continue;
    }

    uniqueNotes.push(normalized);

    if (uniqueNotes.length >= maxNotes) {
      break;
    }
  }

  return uniqueNotes;
}

function buildApprovalData(data: ProposalPdfAppendixData) {
  const printedName = data.contactName.trim() || data.clientName.trim();
  const title = data.contactTitle.trim();
  const approvalDate = data.approvalDate || data.signature?.signedAt || data.issueDate;
  const signatureDataUrl =
    data.signature?.signatureDataUrl ?? data.signature?.signatureImageUrl ?? null;
  const signatureImageBytes = data.signature?.signatureImageBytes ?? null;
  const signatureStrokes = data.signature?.signatureStrokes ?? null;

  return {
    clientName: data.clientName,
    contactName: data.contactName || undefined,
    contactTitle: data.contactTitle || undefined,
    issueDate: data.issueDate,
    approvalDate,
    signatureDataUrl,
    signatureImageBytes,
    signatureStrokes,
    signatureImageUrl: data.signature?.signatureImageUrl ?? null,
    printedName,
    title,
    displayDate: formatProposalDate(approvalDate),
    hasSignature: Boolean(
      signatureDataUrl ||
        (signatureImageBytes && signatureImageBytes.length > 0) ||
        (signatureStrokes && signatureStrokes.length > 0),
    ),
  };
}

export interface NormalizedClosingPageData extends ProposalPdfAppendixData {
  scopeBullets: string[];
  notesList: string[];
  approvalSentence: string;
  approval: ProposalPdfClosingApprovalData & {
    printedName: string;
    title: string;
    displayDate: string;
    hasSignature: boolean;
  };
  lineItems: ProposalPdfPricingBreakdownLineItem[];
}

export function normalizeClosingPageData(
  data: ProposalPdfAppendixData,
): NormalizedClosingPageData {
  const normalizedLineItems = data.lineItems.map((item) => ({
    ...item,
    description: normalizeLineItemDescription(item),
  }));
  const scopeBullets = normalizeScopeBullets({
    ...data,
    lineItems: normalizedLineItems,
  });
  const notesList = dedupeNotes(data.notes, [
    ...scopeBullets,
    ...normalizedLineItems.map((item) => item.description),
  ]);

  return {
    ...data,
    lineItems: normalizedLineItems,
    scopeBullets,
    notesList,
    approvalSentence: DEFAULT_APPROVAL_SENTENCE,
    approval: buildApprovalData(data),
  };
}
