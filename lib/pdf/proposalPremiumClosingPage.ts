import {
  PDFDocument,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFPage,
  type PDFImage,
  type RGB,
} from "pdf-lib";

import {
  normalizeClosingPageData,
  type NormalizedClosingPageData,
} from "@/lib/pdf/proposalClosingPageData";
import { formatProposalDate } from "@/lib/pdf/proposalDateFormatting";
import { assertProposalPdfDevelopmentValidity } from "@/lib/pdf/proposalPdfValidation";
import type {
  ProposalPdfAppendixData,
  ProposalPdfPricingBreakdownLineItem,
} from "@/lib/pdf/pdfTypes";

const LETTER_SIZE = {
  width: 612,
  height: 792,
};

const PREMIUM_COLORS = {
  navy: rgb(17 / 255, 34 / 255, 58 / 255),
  slate: rgb(52 / 255, 63 / 255, 82 / 255),
  charcoal: rgb(34 / 255, 42 / 255, 56 / 255),
  muted: rgb(105 / 255, 114 / 255, 128 / 255),
  line: rgb(213 / 255, 219 / 255, 227 / 255),
  panel: rgb(246 / 255, 248 / 255, 251 / 255),
  panelAlt: rgb(239 / 255, 243 / 255, 248 / 255),
  recurring: rgb(17 / 255, 100 / 255, 157 / 255),
  oneTime: rgb(173 / 255, 125 / 255, 21 / 255),
  discount: rgb(176 / 255, 49 / 255, 49 / 255),
  tax: rgb(102 / 255, 110 / 255, 123 / 255),
  accent: rgb(191 / 255, 31 / 255, 54 / 255),
  white: rgb(1, 1, 1),
} as const;

const WHY_MTEX_POINTS = [
  "Consistent service execution",
  "Direct accountability and quality control",
  "Flexible support built around your facility needs",
];

const SERVICE_COMMITMENT_COPY =
  "If any service issue is identified, M-Tex will address and resolve it within 24 hours. If not corrected, that service visit will be credited.";

type ClosingFonts = {
  regular: PDFFont;
  bold: PDFFont;
};

type LayoutProfile = {
  name: string;
  margin: number;
  gap: number;
  headerHeight: number;
  maxScopeBullets: number;
  maxNotes: number;
  cardPadding: number;
  tableHeaderHeight: number;
  rowFontSize: number;
  rowLineHeight: number;
  rowMinHeight: number;
  rowTopPadding: number;
  rowBottomPadding: number;
  totalsHeight: number;
  whyStripHeight: number;
  serviceCommitmentHeight: number;
  approvalHeight: number;
  showNotes: boolean;
  conciseWhyStrip: boolean;
};

type LayoutContext = {
  doc: PDFDocument;
  fonts: ClosingFonts;
  profile: LayoutProfile;
};

type ClosingPagePlan = {
  profile: LayoutProfile;
  scopeBullets: string[];
  pages: Array<{
    title: string;
    includeSummary: boolean;
    includeScope: boolean;
    rows: ProposalPdfPricingBreakdownLineItem[];
    notes: string[];
    includeInvestment: boolean;
    includeWhyStrip: boolean;
    includeApproval: boolean;
  }>;
};

function displayCompanyName(name: string) {
  return name.trim().replace(/^m-tex\b/i, "M-Tex") || "M-Tex Cleaning";
}

const LAYOUT_PROFILES: LayoutProfile[] = [
  {
    name: "standard",
    margin: 32,
    gap: 8,
    headerHeight: 68,
    maxScopeBullets: 3,
    maxNotes: 1,
    cardPadding: 11,
    tableHeaderHeight: 20,
    rowFontSize: 8.75,
    rowLineHeight: 9.5,
    rowMinHeight: 24,
    rowTopPadding: 8,
    rowBottomPadding: 6,
    totalsHeight: 96,
    whyStripHeight: 58,
    serviceCommitmentHeight: 46,
    approvalHeight: 118,
    showNotes: true,
    conciseWhyStrip: false,
  },
  {
    name: "tight",
    margin: 30,
    gap: 7,
    headerHeight: 64,
    maxScopeBullets: 3,
    maxNotes: 1,
    cardPadding: 10,
    tableHeaderHeight: 20,
    rowFontSize: 8.75,
    rowLineHeight: 9.5,
    rowMinHeight: 22,
    rowTopPadding: 7,
    rowBottomPadding: 6,
    totalsHeight: 90,
    whyStripHeight: 52,
    serviceCommitmentHeight: 42,
    approvalHeight: 110,
    showNotes: false,
    conciseWhyStrip: true,
  },
  {
    name: "compact",
    margin: 28,
    gap: 5,
    headerHeight: 60,
    maxScopeBullets: 2,
    maxNotes: 0,
    cardPadding: 9,
    tableHeaderHeight: 18,
    rowFontSize: 8.3,
    rowLineHeight: 8.8,
    rowMinHeight: 19,
    rowTopPadding: 6,
    rowBottomPadding: 4,
    totalsHeight: 84,
    whyStripHeight: 48,
    serviceCommitmentHeight: 40,
    approvalHeight: 100,
    showNotes: false,
    conciseWhyStrip: true,
  },
  {
    name: "minimum",
    margin: 22,
    gap: 3,
    headerHeight: 52,
    maxScopeBullets: 2,
    maxNotes: 0,
    cardPadding: 7,
    tableHeaderHeight: 15,
    rowFontSize: 7.7,
    rowLineHeight: 8.1,
    rowMinHeight: 17,
    rowTopPadding: 5,
    rowBottomPadding: 3,
    totalsHeight: 74,
    whyStripHeight: 42,
    serviceCommitmentHeight: 34,
    approvalHeight: 90,
    showNotes: false,
    conciseWhyStrip: true,
  },
];

function pageContentWidth(profile: LayoutProfile) {
  return LETTER_SIZE.width - profile.margin * 2;
}

function pageContentHeight(profile: LayoutProfile) {
  return LETTER_SIZE.height - profile.margin * 2;
}

function splitLongWord(font: PDFFont, word: string, fontSize: number, maxWidth: number) {
  if (font.widthOfTextAtSize(word, fontSize) <= maxWidth) {
    return [word];
  }

  const segments: string[] = [];
  let remaining = word;

  while (remaining.length > 0) {
    let length = remaining.length;

    while (
      length > 1 &&
      font.widthOfTextAtSize(`${remaining.slice(0, length)}-`, fontSize) > maxWidth
    ) {
      length -= 1;
    }

    const isLast = length >= remaining.length;
    const segment = remaining.slice(0, Math.max(length, 1));
    segments.push(isLast ? segment : `${segment}-`);
    remaining = remaining.slice(Math.max(length, 1));
  }

  return segments;
}

function createTextLines(font: PDFFont, text: string, fontSize: number, maxWidth: number) {
  const words = text
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .flatMap((word) => splitLongWord(font, word, fontSize, maxWidth));
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;

    if (!current || font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate;
      continue;
    }

    lines.push(current);
    current = word;
  }

  if (current) {
    lines.push(current);
  }

  return lines.length > 0 ? lines : [""];
}

function measureTextHeight(
  font: PDFFont,
  text: string,
  fontSize: number,
  maxWidth: number,
  lineHeight: number,
) {
  return createTextLines(font, text, fontSize, maxWidth).length * lineHeight;
}

function drawTextLines(params: {
  page: PDFPage;
  lines: string[];
  x: number;
  top: number;
  font: PDFFont;
  fontSize: number;
  color: RGB;
  lineHeight: number;
}) {
  const { page, lines, x, top, font, fontSize, color, lineHeight } = params;

  lines.forEach((line, index) => {
    page.drawText(line, {
      x,
      y: LETTER_SIZE.height - top - fontSize - index * lineHeight,
      font,
      size: fontSize,
      color,
    });
  });
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(value);
}

function quantityLabel(item: ProposalPdfPricingBreakdownLineItem) {
  if (
    (item.category === "discount" || item.category === "tax") &&
    item.quantity == null &&
    !item.unitLabel
  ) {
    return "";
  }

  if (typeof item.quantity === "string" && item.quantity.trim()) {
    return item.quantity.trim();
  }

  if (typeof item.quantity === "number" && item.unitLabel) {
    const unit = item.unitLabel.trim().toLowerCase();

    if (unit === "weekly") {
      return item.quantity === 1 ? "Weekly" : `${item.quantity}x Weekly`;
    }

    if (unit === "monthly") {
      return item.quantity === 1 ? "Monthly" : `${item.quantity}x Monthly`;
    }

    if (unit === "job") {
      return item.quantity === 1 ? "1 Job" : `${item.quantity} Jobs`;
    }

    return `${item.quantity} ${item.unitLabel}`;
  }

  if (typeof item.quantity === "number") {
    return String(item.quantity);
  }

  if (item.unitLabel?.trim()) {
    return item.unitLabel.trim();
  }

  return "";
}

function rowAccentColor(category: ProposalPdfPricingBreakdownLineItem["category"]) {
  switch (category) {
    case "one-time":
      return PREMIUM_COLORS.oneTime;
    case "discount":
      return PREMIUM_COLORS.discount;
    case "tax":
      return PREMIUM_COLORS.tax;
    default:
      return PREMIUM_COLORS.recurring;
  }
}

function decodeBase64Bytes(value: string) {
  if (typeof atob === "function") {
    const binary = atob(value);
    const bytes = new Uint8Array(binary.length);

    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }

    return bytes;
  }

  const maybeBuffer = (globalThis as {
    Buffer?: {
      from(input: string, encoding: string): Uint8Array;
    };
  }).Buffer;

  if (maybeBuffer) {
    return Uint8Array.from(maybeBuffer.from(value, "base64"));
  }

  throw new Error("Unable to decode signature bytes.");
}

async function embedSignatureImage(
  context: LayoutContext,
  data: NormalizedClosingPageData["approval"],
): Promise<PDFImage | null> {
  const dataUrl = data.signatureDataUrl || data.signatureImageUrl;

  if (dataUrl) {
    const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);

    if (match) {
      const mimeType = match[1];
      const bytes = decodeBase64Bytes(match[2]);

      if (mimeType === "image/jpeg" || mimeType === "image/jpg") {
        return context.doc.embedJpg(bytes);
      }

      return context.doc.embedPng(bytes);
    }
  }

  if (data.signatureImageBytes && data.signatureImageBytes.length > 0) {
    try {
      return await context.doc.embedPng(data.signatureImageBytes);
    } catch {
      try {
        return await context.doc.embedJpg(data.signatureImageBytes);
      } catch {
        return null;
      }
    }
  }

  return null;
}

async function createLayoutContext(
  doc: PDFDocument,
  profile: LayoutProfile,
): Promise<LayoutContext> {
  const [regular, bold] = await Promise.all([
    doc.embedFont(StandardFonts.Helvetica),
    doc.embedFont(StandardFonts.HelveticaBold),
  ]);

  return {
    doc,
    profile,
    fonts: {
      regular,
      bold,
    },
  };
}

function measureSummaryHeight(data: NormalizedClosingPageData, context: LayoutContext) {
  const width = pageContentWidth(context.profile);
  const columnWidth = (width - context.profile.cardPadding * 3) / 2;
  const valueWidth = columnWidth;
  const valueFontSize = context.profile.name === "minimum" ? 8.6 : 9.25;
  const valueLineHeight = context.profile.name === "minimum" ? 10 : 11;
  const leftHeight =
    12 +
    measureTextHeight(
      context.fonts.regular,
      data.clientName || "Client",
      valueFontSize,
      valueWidth,
      valueLineHeight,
    ) +
    8 +
    measureTextHeight(
      context.fonts.regular,
      [data.contactName, data.contactTitle].filter(Boolean).join(", ") || "Primary contact",
      valueFontSize,
      valueWidth,
      valueLineHeight,
    );
  const rightHeight =
    12 +
    measureTextHeight(
      context.fonts.regular,
      data.siteName || "Service Location",
      valueFontSize,
      valueWidth,
      valueLineHeight,
    ) +
    8 +
    measureTextHeight(
      context.fonts.regular,
      data.siteAddress || "Address not provided",
      valueFontSize,
      valueWidth,
      valueLineHeight,
    ) +
    8 +
    measureTextHeight(
      context.fonts.regular,
      data.frequency || "TBD",
      valueFontSize,
      valueWidth,
      valueLineHeight,
    );

  const minimumHeight = context.profile.name === "minimum" ? 62 : 72;

  return Math.max(
    minimumHeight,
    18 + Math.max(leftHeight, rightHeight) + context.profile.cardPadding,
  );
}

function measureScopeHeight(bullets: string[], context: LayoutContext) {
  if (bullets.length === 0) {
    return 0;
  }

  const fontSize = context.profile.name === "minimum" ? 8.2 : 8.9;
  const lineHeight = context.profile.name === "minimum" ? 10 : 11;
  const textHeight = bullets.reduce((sum, bullet) => {
    return (
      sum +
      measureTextHeight(
        context.fonts.regular,
        bullet,
        fontSize,
        pageContentWidth(context.profile) - 34,
        lineHeight,
      )
    );
  }, 0);

  return 24 + textHeight + Math.max(bullets.length - 1, 0) * 3 + 8;
}

function measureNotesHeight(notes: string[], context: LayoutContext) {
  if (notes.length === 0) {
    return 0;
  }

  const textHeight = notes.reduce((sum, note) => {
    return sum + measureTextHeight(context.fonts.regular, note, 8.35, pageContentWidth(context.profile) - 28, 10);
  }, 0);

  return 24 + textHeight + Math.max(notes.length - 1, 0) * 6 + 8;
}

function measurePricingRowHeight(
  item: ProposalPdfPricingBreakdownLineItem,
  context: LayoutContext,
) {
  const descriptionHeight = measureTextHeight(
    context.fonts.bold,
    item.description,
    context.profile.rowFontSize,
    236,
    context.profile.rowLineHeight,
  );
  const qtyHeight = measureTextHeight(
    context.fonts.regular,
    quantityLabel(item),
    context.profile.rowFontSize,
    88,
    context.profile.rowLineHeight,
  );

  return Math.max(
    context.profile.rowMinHeight,
    context.profile.rowTopPadding +
      Math.max(descriptionHeight, qtyHeight) +
      context.profile.rowBottomPadding,
  );
}

function measurePricingHeight(
  rows: ProposalPdfPricingBreakdownLineItem[],
  context: LayoutContext,
) {
  return (
    16 +
    context.profile.tableHeaderHeight +
    rows.reduce((sum, row) => sum + measurePricingRowHeight(row, context), 0)
  );
}

function measureWhyStripHeight(context: LayoutContext) {
  const points = context.profile.conciseWhyStrip
    ? WHY_MTEX_POINTS.map((point) => point.replace(" and ", " & "))
    : WHY_MTEX_POINTS;
  const fontSize = context.profile.name === "minimum" ? 7.5 : 8.1;
  const lineHeight = context.profile.name === "minimum" ? 8.8 : 9.6;
  const textWidth = pageContentWidth(context.profile) - 34;
  const bulletsHeight = points.reduce((sum, point) => {
    return sum + createTextLines(context.fonts.regular, point, fontSize, textWidth).length * lineHeight;
  }, 0);

  return Math.max(
    context.profile.whyStripHeight,
    24 + bulletsHeight + Math.max(points.length - 1, 0) * 4 + 10,
  );
}

function measureServiceCommitmentHeight(context: LayoutContext) {
  const fontSize = context.profile.name === "minimum" ? 7.6 : 8.1;
  const lineHeight = context.profile.name === "minimum" ? 9 : 10;
  const lines = createTextLines(
    context.fonts.regular,
    SERVICE_COMMITMENT_COPY,
    fontSize,
    pageContentWidth(context.profile) - 28,
  );

  return Math.max(
    context.profile.serviceCommitmentHeight,
    26 + lines.length * lineHeight + 8,
  );
}

function buildInlineApprovalFields(
  approvalData: NormalizedClosingPageData["approval"],
) {
  return [
    `Printed Name: ${approvalData.printedName || ""}`,
    `Title: ${approvalData.title || ""}`,
    `Date: ${approvalData.displayDate || ""}`,
  ];
}

function getApprovalLayout(
  context: LayoutContext,
  approvalData: NormalizedClosingPageData["approval"],
) {
  const sentenceFontSize = context.profile.name === "minimum" ? 7.8 : 8.5;
  const sentenceLineHeight = context.profile.name === "minimum" ? 9 : 10;
  const sentenceLines = createTextLines(
    context.fonts.regular,
    "By signing below, the client acknowledges review and approval of this proposal and authorizes M-Tex Cleaning to proceed based on the terms, scope, and pricing contained in this proposal.",
    sentenceFontSize,
    pageContentWidth(context.profile) - 24,
  );
  const signatureLabelFontSize = context.profile.name === "minimum" ? 7.4 : 7.7;
  const signatureLabelLineHeight = context.profile.name === "minimum" ? 8.6 : 9.2;
  const sentenceToSignatureLabelGap =
    context.profile.name === "minimum" ? 11 : 12;
  const signatureLabelToLineGap =
    context.profile.name === "minimum" ? 4.5 : 5.5;
  const lineToFieldGap = context.profile.name === "minimum" ? 14 : 16;
  const fieldFontSize = context.profile.name === "minimum" ? 8 : 8.55;
  const fieldLineHeight = context.profile.name === "minimum" ? 9.4 : 10;
  const fieldRowGap = context.profile.name === "minimum" ? 6.5 : 7.5;
  const fieldLineGroups = buildInlineApprovalFields(approvalData).map((line) =>
    createTextLines(
      context.fonts.regular,
      line,
      fieldFontSize,
      pageContentWidth(context.profile) - 24,
    ),
  );
  const fieldsHeight =
    fieldLineGroups.reduce((sum, lines) => sum + lines.length * fieldLineHeight, 0) +
    Math.max(fieldLineGroups.length - 1, 0) * fieldRowGap;
  const height = Math.max(
    context.profile.approvalHeight,
    28 +
      sentenceLines.length * sentenceLineHeight +
      sentenceToSignatureLabelGap +
      signatureLabelLineHeight +
      signatureLabelToLineGap +
      lineToFieldGap +
      fieldsHeight,
  );

  return {
    sentenceFontSize,
    sentenceLineHeight,
    sentenceLines,
    signatureLabelFontSize,
    signatureLabelLineHeight,
    sentenceToSignatureLabelGap,
    signatureLabelToLineGap,
    lineToFieldGap,
    fieldFontSize,
    fieldLineHeight,
    fieldRowGap,
    fieldLineGroups,
    height,
  };
}

function measureApprovalHeight(
  context: LayoutContext,
  approvalData: NormalizedClosingPageData["approval"],
) {
  return getApprovalLayout(context, approvalData).height;
}

export function drawHeaderBand(
  page: PDFPage,
  data: NormalizedClosingPageData,
  y: number,
  context: LayoutContext,
) {
  const width = pageContentWidth(context.profile);
  const x = context.profile.margin;

  page.drawRectangle({
    x,
    y: LETTER_SIZE.height - y - context.profile.headerHeight,
    width,
    height: context.profile.headerHeight,
    color: PREMIUM_COLORS.navy,
  });
  page.drawRectangle({
    x,
    y: LETTER_SIZE.height - y - context.profile.headerHeight,
    width: 6,
    height: context.profile.headerHeight,
    color: PREMIUM_COLORS.accent,
  });
  page.drawLine({
    start: { x: x + 18, y: LETTER_SIZE.height - y - context.profile.headerHeight + 16 },
    end: {
      x: x + width - 18,
      y: LETTER_SIZE.height - y - context.profile.headerHeight + 16,
    },
    color: PREMIUM_COLORS.white,
    thickness: 0.75,
  });

  page.drawText(displayCompanyName(data.companyName), {
    x: x + 18,
    y: LETTER_SIZE.height - y - 22,
    font: context.fonts.bold,
    size: context.profile.name === "minimum" ? 10.4 : 11.5,
    color: PREMIUM_COLORS.white,
  });
  page.drawText("Service Investment Summary", {
    x: x + 18,
    y: LETTER_SIZE.height - y - 44,
    font: context.fonts.bold,
    size: context.profile.name === "minimum" ? 16.5 : 18,
    color: PREMIUM_COLORS.white,
  });

  const proposalLabel = `Proposal # ${data.proposalNumber || "TBD"}`;
  const issueDateLabel = `Issue Date ${formatProposalDate(data.issueDate) || "TBD"}`;
  const proposalWidth = context.fonts.bold.widthOfTextAtSize(proposalLabel, 9);
  const issueDateWidth = context.fonts.regular.widthOfTextAtSize(issueDateLabel, 9);

  page.drawText(proposalLabel, {
    x: x + width - 18 - proposalWidth,
    y: LETTER_SIZE.height - y - 24,
    font: context.fonts.bold,
    size: 9,
    color: PREMIUM_COLORS.white,
  });
  page.drawText(issueDateLabel, {
    x: x + width - 18 - issueDateWidth,
    y: LETTER_SIZE.height - y - 42,
    font: context.fonts.regular,
    size: 9,
    color: PREMIUM_COLORS.white,
  });

  return y + context.profile.headerHeight + context.profile.gap;
}

export function drawClientSiteSummaryCard(
  page: PDFPage,
  data: NormalizedClosingPageData,
  y: number,
  context: LayoutContext,
) {
  const height = measureSummaryHeight(data, context);
  const x = context.profile.margin;
  const width = pageContentWidth(context.profile);
  const columnWidth = (width - context.profile.cardPadding * 3) / 2;
  const leftX = x + context.profile.cardPadding;
  const rightX = leftX + columnWidth + context.profile.cardPadding;
  const labelFontSize = context.profile.name === "minimum" ? 6.8 : 7.2;
  const valueFontSize = context.profile.name === "minimum" ? 8.6 : 9.25;
  const valueLineHeight = context.profile.name === "minimum" ? 10 : 11;

  page.drawRectangle({
    x,
    y: LETTER_SIZE.height - y - height,
    width,
    height,
    color: PREMIUM_COLORS.panel,
    borderColor: PREMIUM_COLORS.line,
    borderWidth: 1,
  });
  page.drawText("Client / Site Summary", {
    x: leftX,
    y: LETTER_SIZE.height - y - 16,
    font: context.fonts.bold,
    size: context.profile.name === "minimum" ? 9.2 : 10,
    color: PREMIUM_COLORS.slate,
  });
  page.drawLine({
    start: { x: x + width / 2, y: LETTER_SIZE.height - y - height + 10 },
    end: { x: x + width / 2, y: LETTER_SIZE.height - y - 22 },
    color: PREMIUM_COLORS.line,
    thickness: 1,
  });

  const drawField = (label: string, value: string, drawX: number, top: number) => {
    page.drawText(label, {
      x: drawX,
      y: LETTER_SIZE.height - top - 8,
      font: context.fonts.bold,
      size: labelFontSize,
      color: PREMIUM_COLORS.muted,
    });

    const lines = createTextLines(
      context.fonts.regular,
      value || "Not provided",
      valueFontSize,
      columnWidth,
    );
    drawTextLines({
      page,
      lines,
      x: drawX,
      top: top + 12,
      font: context.fonts.regular,
      fontSize: valueFontSize,
      color: PREMIUM_COLORS.charcoal,
      lineHeight: valueLineHeight,
    });

    return top + 12 + lines.length * valueLineHeight;
  };

  let leftTop = y + 24;
  leftTop = drawField("Client Name", data.clientName || "Client", leftX, leftTop) + 6;
  drawField(
    "Contact Name / Title",
    [data.contactName, data.contactTitle].filter(Boolean).join(", ") || "Primary contact",
    leftX,
    leftTop,
  );

  let rightTop = y + 24;
  rightTop = drawField("Site Name", data.siteName || "Service Location", rightX, rightTop) + 6;
  rightTop = drawField("Site Address", data.siteAddress || "Address not provided", rightX, rightTop) + 6;
  drawField("Service Frequency", data.frequency || "TBD", rightX, rightTop);

  return y + height + context.profile.gap;
}

export function drawScopeSnapshot(
  page: PDFPage,
  bullets: string[],
  y: number,
  context: LayoutContext,
) {
  if (bullets.length === 0) {
    return y;
  }

  const height = measureScopeHeight(bullets, context);
  const x = context.profile.margin;
  const width = pageContentWidth(context.profile);
  const fontSize = context.profile.name === "minimum" ? 8.2 : 8.9;
  const lineHeight = context.profile.name === "minimum" ? 10 : 11;

  page.drawRectangle({
    x,
    y: LETTER_SIZE.height - y - height,
    width,
    height,
    color: PREMIUM_COLORS.white,
    borderColor: PREMIUM_COLORS.line,
    borderWidth: 1,
  });
  page.drawText("Scope Snapshot", {
    x: x + 14,
    y: LETTER_SIZE.height - y - 16,
    font: context.fonts.bold,
    size: context.profile.name === "minimum" ? 9.2 : 10,
    color: PREMIUM_COLORS.slate,
  });

  let currentTop = y + 24;

  for (const bullet of bullets) {
    const lines = createTextLines(
      context.fonts.regular,
      bullet,
      fontSize,
      width - 34,
    );

    page.drawCircle({
      x: x + 16,
      y: LETTER_SIZE.height - currentTop - 5,
      size: 2.1,
      color: PREMIUM_COLORS.accent,
    });
    drawTextLines({
      page,
      lines,
      x: x + 24,
      top: currentTop,
      font: context.fonts.regular,
      fontSize,
      color: PREMIUM_COLORS.charcoal,
      lineHeight,
    });
    currentTop += lines.length * lineHeight + 3;
  }

  return y + height + context.profile.gap;
}

export function drawPremiumPricingTable(
  page: PDFPage,
  rows: ProposalPdfPricingBreakdownLineItem[],
  y: number,
  availableHeight: number,
  context: LayoutContext,
) {
  const x = context.profile.margin;
  const width = pageContentWidth(context.profile);
  let currentY = y;
  let drawnRowCount = 0;

  page.drawText("Pricing Breakdown", {
    x,
    y: LETTER_SIZE.height - currentY - 12,
    font: context.fonts.bold,
    size: context.profile.name === "minimum" ? 9.6 : 10.8,
    color: PREMIUM_COLORS.slate,
  });
  currentY += 16;

  page.drawRectangle({
    x,
    y: LETTER_SIZE.height - currentY - context.profile.tableHeaderHeight,
    width,
    height: context.profile.tableHeaderHeight,
    color: PREMIUM_COLORS.panelAlt,
    borderColor: PREMIUM_COLORS.line,
    borderWidth: 1,
  });

  const headers = [
    { label: "Description", x: x + 14, width: 246, alignRight: false },
    { label: "Frequency / Qty", x: x + 266, width: 88, alignRight: false },
    { label: "Unit Price", x: x + 370, width: 74, alignRight: true },
    { label: "Amount", x: x + 456, width: 82, alignRight: true },
  ];

  for (const header of headers) {
    const textWidth = context.fonts.bold.widthOfTextAtSize(header.label, 7.9);
    page.drawText(header.label, {
      x: header.alignRight ? header.x + header.width - textWidth : header.x,
      y: LETTER_SIZE.height - currentY - 14,
      font: context.fonts.bold,
      size: 7.9,
      color: PREMIUM_COLORS.slate,
    });
  }

  currentY += context.profile.tableHeaderHeight;

  for (const [index, row] of rows.entries()) {
    const rowHeight = measurePricingRowHeight(row, context);

    if (currentY + rowHeight - y > availableHeight) {
      break;
    }

    const fillColor = index % 2 === 0 ? PREMIUM_COLORS.white : PREMIUM_COLORS.panel;
    const accentColor = rowAccentColor(row.category);
    const descriptionLines = createTextLines(
      context.fonts.bold,
      row.description,
      context.profile.rowFontSize,
      236,
    );
    const qtyLines = createTextLines(
      context.fonts.regular,
      quantityLabel(row),
      context.profile.rowFontSize,
      88,
    );
    const unitText = typeof row.unitPrice === "number" ? formatCurrency(row.unitPrice) : "";
    const amountText = formatCurrency(row.amount);

    page.drawRectangle({
      x,
      y: LETTER_SIZE.height - currentY - rowHeight,
      width,
      height: rowHeight,
      color: fillColor,
      borderColor: PREMIUM_COLORS.line,
      borderWidth: 0.75,
    });
    page.drawRectangle({
      x,
      y: LETTER_SIZE.height - currentY - rowHeight,
      width: 4,
      height: rowHeight,
      color: accentColor,
    });
    drawTextLines({
      page,
      lines: descriptionLines,
      x: x + 14,
      top: currentY + context.profile.rowTopPadding,
      font: context.fonts.bold,
      fontSize: context.profile.rowFontSize,
      color: PREMIUM_COLORS.charcoal,
      lineHeight: context.profile.rowLineHeight,
    });
    drawTextLines({
      page,
      lines: qtyLines,
      x: x + 266,
      top: currentY + context.profile.rowTopPadding,
      font: context.fonts.regular,
      fontSize: context.profile.rowFontSize,
      color: PREMIUM_COLORS.charcoal,
      lineHeight: context.profile.rowLineHeight,
    });

    const moneyBaseline = LETTER_SIZE.height - currentY - rowHeight / 2 - 1;
    const unitWidth = context.fonts.regular.widthOfTextAtSize(unitText, context.profile.rowFontSize);
    const amountWidth = context.fonts.bold.widthOfTextAtSize(amountText, context.profile.rowFontSize);

    if (unitText) {
      page.drawText(unitText, {
        x: x + 444 - unitWidth,
        y: moneyBaseline,
        font: context.fonts.regular,
        size: context.profile.rowFontSize,
        color: PREMIUM_COLORS.charcoal,
      });
    }
    page.drawText(amountText, {
      x: x + width - 10 - amountWidth,
      y: moneyBaseline,
      font: context.fonts.bold,
      size: context.profile.rowFontSize,
      color: row.amount < 0 ? PREMIUM_COLORS.discount : PREMIUM_COLORS.charcoal,
    });

    currentY += rowHeight;
    drawnRowCount += 1;
  }

  return {
    nextY: currentY + context.profile.gap,
    drawnRows: rows.slice(0, drawnRowCount),
    remainingRows: rows.slice(drawnRowCount),
  };
}

export function drawMonthlyInvestmentBox(
  page: PDFPage,
  data: NormalizedClosingPageData,
  y: number,
  context: LayoutContext,
) {
  const x = context.profile.margin;
  const width = pageContentWidth(context.profile);
  const leftWidth = Math.min(232, width * 0.44);
  const amountFontSize = context.profile.name === "minimum" ? 24 : 28;
  const amountText = formatCurrency(data.monthlyTotal);

  page.drawRectangle({
    x,
    y: LETTER_SIZE.height - y - context.profile.totalsHeight,
    width,
    height: context.profile.totalsHeight,
    color: PREMIUM_COLORS.panel,
    borderColor: PREMIUM_COLORS.line,
    borderWidth: 1,
  });
  page.drawRectangle({
    x,
    y: LETTER_SIZE.height - y - context.profile.totalsHeight,
    width: leftWidth,
    height: context.profile.totalsHeight,
    color: PREMIUM_COLORS.navy,
  });
  page.drawRectangle({
    x,
    y: LETTER_SIZE.height - y - context.profile.totalsHeight,
    width: 6,
    height: context.profile.totalsHeight,
    color: PREMIUM_COLORS.accent,
  });

  page.drawText("MONTHLY INVESTMENT", {
    x: x + 16,
    y: LETTER_SIZE.height - y - 18,
    font: context.fonts.bold,
    size: context.profile.name === "minimum" ? 8.4 : 9.4,
    color: PREMIUM_COLORS.white,
  });
  page.drawLine({
    start: { x: x + 16, y: LETTER_SIZE.height - y - 24 },
    end: { x: x + leftWidth - 16, y: LETTER_SIZE.height - y - 24 },
    color: rgb(225 / 255, 231 / 255, 239 / 255),
    thickness: 0.6,
  });
  page.drawText(amountText, {
    x: x + 16,
    y: LETTER_SIZE.height - y - 54,
    font: context.fonts.bold,
    size: amountFontSize,
    color: PREMIUM_COLORS.white,
  });
  page.drawText("Recurring monthly service total", {
    x: x + 16,
    y: LETTER_SIZE.height - y - 73,
    font: context.fonts.regular,
    size: context.profile.name === "minimum" ? 7.3 : 8,
    color: PREMIUM_COLORS.white,
  });

  const totals = [
    ["Recurring Monthly Total", formatCurrency(data.monthlyTotal)],
    ["One-Time Total", formatCurrency(data.oneTimeTotal)],
    ["Tax", formatCurrency(data.tax)],
    ["Total Due", formatCurrency(data.grandTotal)],
  ];
  let rowTop = y + 16;

  for (const [label, value] of totals) {
    page.drawText(label, {
      x: x + leftWidth + 18,
      y: LETTER_SIZE.height - rowTop - 8,
      font: context.fonts.regular,
      size: 8.6,
      color: PREMIUM_COLORS.charcoal,
    });
    const valueWidth = context.fonts.bold.widthOfTextAtSize(value, 8.9);
    page.drawText(value, {
      x: x + width - 16 - valueWidth,
      y: LETTER_SIZE.height - rowTop - 8,
      font: context.fonts.bold,
      size: 8.9,
      color: PREMIUM_COLORS.charcoal,
    });
    rowTop += 17;
  }

  return y + context.profile.totalsHeight + context.profile.gap;
}

export const drawInvestmentHighlightBox = drawMonthlyInvestmentBox;

function drawNotesSection(
  page: PDFPage,
  notes: string[],
  y: number,
  context: LayoutContext,
) {
  const height = measureNotesHeight(notes, context);

  if (height === 0) {
    return y;
  }

  const x = context.profile.margin;
  const width = pageContentWidth(context.profile);
  let currentTop = y + 22;

  page.drawRectangle({
    x,
    y: LETTER_SIZE.height - y - height,
    width,
    height,
    color: PREMIUM_COLORS.panelAlt,
    borderColor: PREMIUM_COLORS.line,
    borderWidth: 1,
  });
  page.drawText("Service Notes", {
    x: x + 12,
    y: LETTER_SIZE.height - y - 15,
    font: context.fonts.bold,
    size: 9.2,
    color: PREMIUM_COLORS.slate,
  });

  for (const note of notes) {
    const lines = createTextLines(context.fonts.regular, note, 8.35, width - 28);
    drawTextLines({
      page,
      lines,
      x: x + 12,
      top: currentTop,
      font: context.fonts.regular,
      fontSize: 8.35,
      color: PREMIUM_COLORS.charcoal,
      lineHeight: 10,
    });
    currentTop += lines.length * 10 + 6;
  }

  return y + height + context.profile.gap;
}

export function drawWhyMTexStrip(
  page: PDFPage,
  y: number,
  context: LayoutContext,
) {
  const x = context.profile.margin;
  const width = pageContentWidth(context.profile);
  const height = measureWhyStripHeight(context);
  const points = context.profile.conciseWhyStrip
    ? WHY_MTEX_POINTS.map((point) => point.replace(" and ", " & "))
    : WHY_MTEX_POINTS;
  const bulletFontSize = context.profile.name === "minimum" ? 7.5 : 8.1;
  const bulletLineHeight = context.profile.name === "minimum" ? 8.8 : 9.6;

  page.drawRectangle({
    x,
    y: LETTER_SIZE.height - y - height,
    width,
    height,
    color: PREMIUM_COLORS.panel,
    borderColor: PREMIUM_COLORS.line,
    borderWidth: 1,
  });
  page.drawText("Why Clients Choose M-Tex", {
    x: x + 12,
    y: LETTER_SIZE.height - y - 15,
    font: context.fonts.bold,
    size: context.profile.name === "minimum" ? 8.8 : 9.6,
    color: PREMIUM_COLORS.slate,
  });

  let currentTop = y + 24;

  points.forEach((point, index) => {
    const lines = createTextLines(
      context.fonts.regular,
      point,
      bulletFontSize,
      width - 34,
    );

    page.drawCircle({
      x: x + 16,
      y: LETTER_SIZE.height - currentTop - 4,
      size: 2.1,
      color: PREMIUM_COLORS.accent,
    });
    drawTextLines({
      page,
      lines,
      x: x + 24,
      top: currentTop - 1,
      font: context.fonts.regular,
      fontSize: bulletFontSize,
      color: PREMIUM_COLORS.charcoal,
      lineHeight: bulletLineHeight,
    });
    currentTop += lines.length * bulletLineHeight + (index === points.length - 1 ? 0 : 4);
  });

  return y + height + context.profile.gap;
}

function drawServiceCommitmentSection(
  page: PDFPage,
  y: number,
  context: LayoutContext,
) {
  const x = context.profile.margin;
  const width = pageContentWidth(context.profile);
  const height = measureServiceCommitmentHeight(context);
  const fontSize = context.profile.name === "minimum" ? 7.6 : 8.1;
  const lineHeight = context.profile.name === "minimum" ? 9 : 10;
  const lines = createTextLines(
    context.fonts.regular,
    SERVICE_COMMITMENT_COPY,
    fontSize,
    width - 28,
  );

  page.drawRectangle({
    x,
    y: LETTER_SIZE.height - y - height,
    width,
    height,
    color: PREMIUM_COLORS.panelAlt,
    borderColor: PREMIUM_COLORS.line,
    borderWidth: 1,
  });
  page.drawRectangle({
    x,
    y: LETTER_SIZE.height - y - height,
    width: 5,
    height,
    color: PREMIUM_COLORS.accent,
  });
  page.drawText("Service Commitment", {
    x: x + 14,
    y: LETTER_SIZE.height - y - 15,
    font: context.fonts.bold,
    size: context.profile.name === "minimum" ? 8.9 : 9.7,
    color: PREMIUM_COLORS.slate,
  });
  drawTextLines({
    page,
    lines,
    x: x + 14,
    top: y + 22,
    font: context.fonts.regular,
    fontSize,
    color: PREMIUM_COLORS.charcoal,
    lineHeight,
  });

  return y + height + context.profile.gap;
}

export async function drawApprovalSection(
  page: PDFPage,
  approvalData: NormalizedClosingPageData["approval"],
  y: number,
  context: LayoutContext,
) {
  const x = context.profile.margin;
  const width = pageContentWidth(context.profile);
  const layout = getApprovalLayout(context, approvalData);
  const fieldLineGroups = layout.fieldLineGroups.map((lines) => ({ lines }));
  const validationIssues = fieldLineGroups.flatMap((field, index) => {
    const label = index === 0 ? "Printed Name:" : index === 1 ? "Title:" : "Date:";

    if (!field.lines[0]?.startsWith(label)) {
      return [`approval field did not render inline for ${label.replace(":", "").toLowerCase()}`];
    }

    return [];
  });
  const height = layout.height;

  page.drawRectangle({
    x,
    y: LETTER_SIZE.height - y - height,
    width,
    height,
    color: PREMIUM_COLORS.white,
    borderColor: PREMIUM_COLORS.line,
    borderWidth: 1,
  });
  page.drawText("Approval", {
    x: x + 12,
    y: LETTER_SIZE.height - y - 15,
    font: context.fonts.bold,
    size: context.profile.name === "minimum" ? 9.2 : 10,
    color: PREMIUM_COLORS.slate,
  });
  drawTextLines({
    page,
    lines: layout.sentenceLines,
    x: x + 12,
    top: y + 20,
    font: context.fonts.regular,
    fontSize: layout.sentenceFontSize,
    color: PREMIUM_COLORS.charcoal,
    lineHeight: layout.sentenceLineHeight,
  });

  const sentenceBottomTop =
    y + 20 + layout.sentenceLines.length * layout.sentenceLineHeight;
  const signatureLabelTop =
    sentenceBottomTop + layout.sentenceToSignatureLabelGap;
  const signatureLineTop =
    signatureLabelTop +
    layout.signatureLabelLineHeight +
    layout.signatureLabelToLineGap;
  const signatureLineY = LETTER_SIZE.height - signatureLineTop;

  page.drawLine({
    start: { x: x + 12, y: signatureLineY },
    end: { x: x + width - 12, y: signatureLineY },
    color: PREMIUM_COLORS.line,
    thickness: 1,
  });

  if (approvalData.hasSignature) {
    const signatureImage = await embedSignatureImage(context, approvalData);

    if (signatureImage) {
      const aspectRatio = signatureImage.width / signatureImage.height;
      const drawHeight = 28;
      const drawWidth = Math.min(140, drawHeight * aspectRatio);

      page.drawImage(signatureImage, {
        x: x + 16,
        y: signatureLineY - drawHeight + 8,
        width: drawWidth,
        height: drawHeight,
      });
    }
  }

  page.drawText("Client Authorized Signature", {
    x: x + 12,
    y:
      LETTER_SIZE.height -
      signatureLabelTop -
      layout.signatureLabelFontSize,
    font: context.fonts.regular,
    size: layout.signatureLabelFontSize,
    color: PREMIUM_COLORS.muted,
  });

  if (signatureLabelTop >= signatureLineTop) {
    validationIssues.push("signature label did not render above the signature line");
  }

  assertProposalPdfDevelopmentValidity("approval", validationIssues);

  let fieldTop = signatureLineTop + layout.lineToFieldGap;

  for (const field of fieldLineGroups) {
    drawTextLines({
      page,
      lines: field.lines,
      x: x + 12,
      top: fieldTop,
      font: context.fonts.regular,
      fontSize: layout.fieldFontSize,
      color: PREMIUM_COLORS.charcoal,
      lineHeight: layout.fieldLineHeight,
    });
    fieldTop += field.lines.length * layout.fieldLineHeight + layout.fieldRowGap;
  }

  return y + height + context.profile.gap;
}

function fitsSinglePage(data: NormalizedClosingPageData, context: LayoutContext) {
  const notes = context.profile.showNotes
    ? data.notesList.slice(0, context.profile.maxNotes)
    : [];
  const scopeBullets = data.scopeBullets.slice(0, context.profile.maxScopeBullets);
  const totalHeight =
    context.profile.headerHeight +
    context.profile.gap +
    measureSummaryHeight(data, context) +
    context.profile.gap +
    measureScopeHeight(scopeBullets, context) +
    context.profile.gap +
    measurePricingHeight(data.lineItems, context) +
    context.profile.gap +
    context.profile.totalsHeight +
    context.profile.gap +
    (notes.length > 0 ? measureNotesHeight(notes, context) + context.profile.gap : 0) +
    measureWhyStripHeight(context) +
    context.profile.gap +
    measureServiceCommitmentHeight(context) +
    context.profile.gap +
    measureApprovalHeight(context, data.approval);

  return {
    fits: totalHeight <= pageContentHeight(context.profile),
    notes,
    scopeBullets,
  };
}

function splitRowsForOverflow(data: NormalizedClosingPageData, context: LayoutContext) {
  const contentHeight = pageContentHeight(context.profile);
  const notes = context.profile.showNotes
    ? data.notesList.slice(0, context.profile.maxNotes)
    : [];
  const tablePaddingHeight = 16 + context.profile.tableHeaderHeight + context.profile.gap;
  const secondPageFixedHeight =
    context.profile.headerHeight +
    context.profile.gap +
    context.profile.totalsHeight +
    context.profile.gap +
    (notes.length > 0 ? measureNotesHeight(notes, context) + context.profile.gap : 0) +
    measureWhyStripHeight(context) +
    context.profile.gap +
    measureServiceCommitmentHeight(context) +
    context.profile.gap +
    measureApprovalHeight(context, data.approval);
  const secondPageRowCapacity = contentHeight - secondPageFixedHeight - tablePaddingHeight;

  const attemptSplit = (scopeBullets: string[]) => {
    const firstPageFixedHeight =
      context.profile.headerHeight +
      context.profile.gap +
      measureSummaryHeight(data, context) +
      (scopeBullets.length > 0
        ? context.profile.gap + measureScopeHeight(scopeBullets, context)
        : 0);
    const firstPageRowCapacity = contentHeight - firstPageFixedHeight - tablePaddingHeight;
    const firstPageRows: ProposalPdfPricingBreakdownLineItem[] = [];
    let usedFirstPageHeight = 0;

    for (const row of data.lineItems) {
      const rowHeight = measurePricingRowHeight(row, context);

      if (
        firstPageRows.length > 0 &&
        usedFirstPageHeight + rowHeight > firstPageRowCapacity
      ) {
        break;
      }

      firstPageRows.push(row);
      usedFirstPageHeight += rowHeight;
    }

    let remainingRows = data.lineItems.slice(firstPageRows.length);

    if (remainingRows.length === 0) {
      const lastRow = firstPageRows.pop();

      if (lastRow) {
        remainingRows = [lastRow];
      }
    }

    const secondPageRows: ProposalPdfPricingBreakdownLineItem[] = [];
    let usedSecondPageHeight = 0;

    for (const row of remainingRows) {
      const rowHeight = measurePricingRowHeight(row, context);

      if (
        secondPageRows.length > 0 &&
        usedSecondPageHeight + rowHeight > secondPageRowCapacity
      ) {
        break;
      }

      secondPageRows.push(row);
      usedSecondPageHeight += rowHeight;
    }

    return {
      scopeBullets,
      firstPageRows,
      secondPageRows,
      fitsAllRows: secondPageRows.length === remainingRows.length,
    };
  };

  const fullScopeBullets = data.scopeBullets.slice(0, context.profile.maxScopeBullets);
  const defaultSplit = attemptSplit(fullScopeBullets);

  if (defaultSplit.fitsAllRows) {
    return {
      scopeBullets: fullScopeBullets,
      notes,
      firstPageRows: defaultSplit.firstPageRows,
      secondPageRows: defaultSplit.secondPageRows,
    };
  }

  const reducedScopeSplit = attemptSplit([]);

  return {
    scopeBullets: reducedScopeSplit.scopeBullets,
    notes,
    firstPageRows: reducedScopeSplit.firstPageRows,
    secondPageRows: reducedScopeSplit.secondPageRows,
  };
}

export function paginateClosingPageOnlyIfRequired(
  data: NormalizedClosingPageData,
  contexts: LayoutContext[],
) {
  for (const context of contexts) {
    const singlePage = fitsSinglePage(data, context);

    if (singlePage.fits) {
      return {
        profile: context.profile,
        scopeBullets: singlePage.scopeBullets,
        pages: [
          {
            title: "Service Investment Summary",
            includeSummary: true,
            includeScope: true,
            rows: data.lineItems,
            notes: singlePage.notes,
            includeInvestment: true,
            includeWhyStrip: true,
            includeApproval: true,
          },
        ],
      } satisfies ClosingPagePlan;
    }
  }

  const overflowContext = contexts[contexts.length - 1];
  const overflow = splitRowsForOverflow(data, overflowContext);

  return {
    profile: overflowContext.profile,
    scopeBullets: overflow.scopeBullets,
    pages: [
      {
        title: "Service Investment Summary",
        includeSummary: true,
        includeScope: true,
        rows: overflow.firstPageRows,
        notes: [],
        includeInvestment: false,
        includeWhyStrip: false,
        includeApproval: false,
      },
      {
        title: "Service Investment Summary",
        includeSummary: false,
        includeScope: false,
        rows: overflow.secondPageRows,
        notes: overflow.notes,
        includeInvestment: true,
        includeWhyStrip: true,
        includeApproval: true,
      },
    ],
  } satisfies ClosingPagePlan;
}

function drawFooter(page: PDFPage, pageNumber: number, pageCount: number, context: LayoutContext) {
  if (pageCount <= 1) {
    return;
  }

  const label = `Closing Summary ${pageNumber} of ${pageCount}`;
  const width = context.fonts.regular.widthOfTextAtSize(label, 7.8);

  page.drawText(label, {
    x: context.profile.margin + pageContentWidth(context.profile) - width,
    y: context.profile.margin - 10,
    font: context.fonts.regular,
    size: 7.8,
    color: PREMIUM_COLORS.muted,
  });
}

export async function buildSalesClosingPage(
  pdfDoc: PDFDocument,
  proposalData: ProposalPdfAppendixData,
) {
  const normalizedData = normalizeClosingPageData(proposalData);
  const contexts = await Promise.all(
    LAYOUT_PROFILES.map((profile) => createLayoutContext(pdfDoc, profile)),
  );
  const pagePlan = paginateClosingPageOnlyIfRequired(normalizedData, contexts);
  const context =
    contexts.find((entry) => entry.profile.name === pagePlan.profile.name) || contexts[0];
  const validationIssues: string[] = [];
  const renderedRowCount = pagePlan.pages.reduce((sum, pageConfig) => {
    return sum + pageConfig.rows.length;
  }, 0);

  if (pagePlan.scopeBullets.length > 3) {
    validationIssues.push("scope snapshot exceeded 3 bullets");
  }

  if (normalizedData.notesList.length > 2) {
    validationIssues.push("notes exceeded 2 items after normalization");
  }

  if (pagePlan.pages.length > 2) {
    validationIssues.push("closing section exceeded 2 pages");
  }

  if (renderedRowCount !== normalizedData.lineItems.length) {
    validationIssues.push("pricing rows were dropped during pagination");
  }

  for (const pageConfig of pagePlan.pages) {
    if (pageConfig.notes.length > 0 && pageConfig.rows.length === 0) {
      validationIssues.push("generated a notes-only closing page");
      break;
    }
  }

  for (const pageConfig of pagePlan.pages) {
    const rowCount = "rows" in pageConfig ? pageConfig.rows.length : 0;

    if (
      pageConfig.includeApproval &&
      !pageConfig.includeInvestment &&
      rowCount === 0
    ) {
      validationIssues.push("generated an approval-only closing page");
      break;
    }
  }

  if (!normalizedData.approval.printedName.trim()) {
    validationIssues.push("approval printed name is missing");
  }

  if (!normalizedData.approval.displayDate.trim()) {
    validationIssues.push("approval date is missing");
  }

  const finalPage = pagePlan.pages[pagePlan.pages.length - 1];

  if (!finalPage?.includeApproval || !finalPage.includeWhyStrip || !finalPage.includeInvestment) {
    validationIssues.push("final closing page omitted a required closing section");
  }

  assertProposalPdfDevelopmentValidity("closing-page", validationIssues);

  for (const [index, pageConfig] of pagePlan.pages.entries()) {
    const page = pdfDoc.addPage([LETTER_SIZE.width, LETTER_SIZE.height]);
    let y = context.profile.margin;

    y = drawHeaderBand(page, normalizedData, y, context);

    if (pageConfig.includeSummary) {
      y = drawClientSiteSummaryCard(page, normalizedData, y, context);
    }

    if (pageConfig.includeScope) {
      y = drawScopeSnapshot(page, pagePlan.scopeBullets, y, context);
    }

    if (pageConfig.rows.length > 0) {
      const tableResult = drawPremiumPricingTable(
        page,
        pageConfig.rows,
        y,
        pageContentHeight(context.profile) - (y - context.profile.margin),
        context,
      );
      y = tableResult.nextY;
    }

    if (pageConfig.includeInvestment) {
      y = drawMonthlyInvestmentBox(page, normalizedData, y, context);
    }

    if (pageConfig.notes.length > 0) {
      y = drawNotesSection(page, pageConfig.notes, y, context);
    }

    if (pageConfig.includeWhyStrip) {
      y = drawWhyMTexStrip(page, y, context);
    }

    if (pageConfig.includeApproval) {
      y = drawServiceCommitmentSection(page, y, context);
      await drawApprovalSection(page, normalizedData.approval, y, context);
    }

    drawFooter(page, index + 1, pagePlan.pages.length, context);
  }
}

export const buildPremiumClosingPage = buildSalesClosingPage;
