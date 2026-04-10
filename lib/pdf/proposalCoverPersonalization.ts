import {
  PDFDocument,
  PDFPage,
  StandardFonts,
  rgb,
  type PDFFont,
} from "pdf-lib";

import { COVER_V2_COORDS } from "@/lib/pdf/proposalBasePdf.constants";
import { formatCoverDateShort } from "@/lib/pdf/proposalDateFormatting";
import { assertProposalPdfDevelopmentValidity } from "@/lib/pdf/proposalPdfValidation";
import type { ProposalPdfAppendixData } from "@/lib/pdf/pdfTypes";

const COVER_CLIENT_TEXT_COLOR = rgb(24 / 255, 38 / 255, 61 / 255);
const COVER_DATE_TEXT_COLOR = rgb(100 / 255, 108 / 255, 123 / 255);
type CoverDateCoords = typeof COVER_V2_COORDS.issueDate;

type CoverTitleFitResult = {
  lines: string[];
  fontSize: number;
  lineHeight: number;
  blockWidth: number;
  blockHeight: number;
};

function normalizeWhitespace(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

export function measureTextWidth(
  text: string,
  font: PDFFont,
  fontSize: number,
  characterSpacing = 0,
) {
  const glyphSpacing = Math.max(text.length - 1, 0) * characterSpacing;

  return font.widthOfTextAtSize(text, fontSize) + glyphSpacing;
}

function lineBlockHeight(
  lineCount: number,
  fontSize: number,
  lineHeight: number,
) {
  if (lineCount <= 0) {
    return 0;
  }

  return fontSize + Math.max(lineCount - 1, 0) * lineHeight;
}

function drawTextWithSpacing(params: {
  page: PDFPage;
  text: string;
  x: number;
  y: number;
  font: PDFFont;
  fontSize: number;
  color: ReturnType<typeof rgb>;
  characterSpacing?: number;
}) {
  const {
    page,
    text,
    x,
    y,
    font,
    fontSize,
    color,
    characterSpacing = 0,
  } = params;

  if (!text) {
    return;
  }

  if (characterSpacing <= 0) {
    page.drawText(text, {
      x,
      y,
      font,
      size: fontSize,
      color,
    });
    return;
  }

  let cursorX = x;

  for (const glyph of text) {
    page.drawText(glyph, {
      x: cursorX,
      y,
      font,
      size: fontSize,
      color,
    });
    cursorX += font.widthOfTextAtSize(glyph, fontSize) + characterSpacing;
  }
}

export function wrapCoverTitleBalanced(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number,
  characterSpacing = 0,
) {
  const normalized = normalizeWhitespace(text);
  const words = normalized.split(" ").filter(Boolean);

  if (words.length < 2) {
    return null;
  }

  let bestCandidate:
    | {
        lines: string[];
        blockWidth: number;
        score: number;
      }
    | null = null;

  for (let breakpoint = 1; breakpoint < words.length; breakpoint += 1) {
    const firstLine = words.slice(0, breakpoint).join(" ");
    const secondLine = words.slice(breakpoint).join(" ");
    const firstLineWidth = measureTextWidth(
      firstLine,
      font,
      fontSize,
      characterSpacing,
    );
    const secondLineWidth = measureTextWidth(
      secondLine,
      font,
      fontSize,
      characterSpacing,
    );

    if (firstLineWidth > maxWidth || secondLineWidth > maxWidth) {
      continue;
    }

    const blockWidth = Math.max(firstLineWidth, secondLineWidth);
    const widthBalancePenalty = Math.abs(firstLineWidth - secondLineWidth);
    const orphanPenalty =
      words.length > 2 && (breakpoint === 1 || breakpoint === words.length - 1)
        ? maxWidth * 0.2
        : 0;
    const score = widthBalancePenalty + orphanPenalty;

    if (!bestCandidate || score < bestCandidate.score) {
      bestCandidate = {
        lines: [firstLine, secondLine],
        blockWidth,
        score,
      };
    }
  }

  return bestCandidate;
}

export function fitCoverTitleText(
  text: string,
  font: PDFFont,
  maxWidth: number,
  preferredSize: number,
  minSize: number,
  lineGap = 4,
  characterSpacing = 0,
): CoverTitleFitResult {
  const normalized = normalizeWhitespace(text);

  if (!normalized) {
    return {
      lines: [],
      fontSize: preferredSize,
      lineHeight: preferredSize + lineGap,
      blockWidth: 0,
      blockHeight: 0,
    };
  }

  for (let fontSize = preferredSize; fontSize >= minSize; fontSize -= 0.25) {
    const singleLineWidth = measureTextWidth(
      normalized,
      font,
      fontSize,
      characterSpacing,
    );

    if (singleLineWidth <= maxWidth) {
      return {
        lines: [normalized],
        fontSize,
        lineHeight: fontSize + lineGap,
        blockWidth: singleLineWidth,
        blockHeight: lineBlockHeight(1, fontSize, fontSize + lineGap),
      };
    }
  }

  for (let fontSize = preferredSize; fontSize >= minSize; fontSize -= 0.25) {
    const wrapped = wrapCoverTitleBalanced(
      normalized,
      font,
      fontSize,
      maxWidth,
      characterSpacing,
    );

    if (!wrapped) {
      continue;
    }

    const lineHeight = fontSize + lineGap;

    return {
      lines: wrapped.lines,
      fontSize,
      lineHeight,
      blockWidth: wrapped.blockWidth,
      blockHeight: lineBlockHeight(wrapped.lines.length, fontSize, lineHeight),
    };
  }

  return {
    lines: [normalized],
    fontSize: minSize,
    lineHeight: minSize + lineGap,
    blockWidth: measureTextWidth(normalized, font, minSize, characterSpacing),
    blockHeight: lineBlockHeight(1, minSize, minSize + lineGap),
  };
}

function fitCoverDateText(
  text: string,
  font: PDFFont,
  coords: CoverDateCoords,
  maxWidth: number,
) {
  let fontSize = coords.fontSize;

  while (
    fontSize > coords.minFontSize &&
    measureTextWidth(text, font, fontSize, coords.characterSpacing) > maxWidth
  ) {
    fontSize -= 0.25;
  }

  return {
    fontSize,
    width: measureTextWidth(text, font, fontSize, coords.characterSpacing),
  };
}

function assertCoverFit(validationIssues: string[]) {
  if (process.env.NODE_ENV === "production" || validationIssues.length === 0) {
    return;
  }

  console.error(`[proposal-pdf:cover] ${validationIssues.join(" | ")}`);
  throw new Error("Cover client name did not fit correctly");
}

export function drawRedesignedCoverFields(
  page: PDFPage,
  proposalData: ProposalPdfAppendixData,
  coords: typeof COVER_V2_COORDS = COVER_V2_COORDS,
  fonts?: {
    clientName: PDFFont;
    issueDate: PDFFont;
  },
) {
  if (!fonts) {
    throw new Error("Fonts are required to draw redesigned cover fields.");
  }

  const requestedClientName = normalizeWhitespace(proposalData.clientName);
  const clientName = requestedClientName || "Client";
  const issueDate = formatCoverDateShort(proposalData.issueDate);

  assertProposalPdfDevelopmentValidity("cover", [
    ...(requestedClientName ? [] : ["clientName is missing for redesigned cover"]),
    ...(issueDate ? [] : ["issueDate is missing for redesigned cover"]),
  ]);

  const nameFit = fitCoverTitleText(
    clientName,
    fonts.clientName,
    coords.clientName.maxWidth,
    coords.clientName.preferredFontSize,
    coords.clientName.minFontSize,
    coords.clientName.lineGap,
    coords.clientName.characterSpacing,
  );
  const lastLineY =
    coords.clientName.y - (nameFit.lines.length - 1) * nameFit.lineHeight;
  const dateFit = fitCoverDateText(
    issueDate,
    fonts.issueDate,
    coords.issueDate,
    Math.max(nameFit.blockWidth, 1),
  );
  const nameBlockLeft = coords.clientName.x;
  const dateX = nameBlockLeft + (nameFit.blockWidth - dateFit.width) / 2;
  const dateY = lastLineY - coords.issueDate.yOffsetBelowName;
  const nameBlockCenter = nameBlockLeft + nameFit.blockWidth / 2;
  const dateCenter = dateX + dateFit.width / 2;
  const validationIssues: string[] = [];

  if (nameFit.lines.length === 0 || nameFit.lines.length > 2) {
    validationIssues.push("client name used more than two lines");
  }

  if (
    nameFit.lines.join(" ") !== clientName ||
    nameFit.lines.some((line) => line.includes("..."))
  ) {
    validationIssues.push("client name was truncated instead of fully rendered");
  }

  if (
    nameFit.blockWidth > coords.clientName.maxWidth + 0.01 ||
    nameFit.lines.some(
      (line) =>
        measureTextWidth(
          line,
          fonts.clientName,
          nameFit.fontSize,
          coords.clientName.characterSpacing,
        ) > coords.clientName.maxWidth + 0.01,
    )
  ) {
    validationIssues.push("client name exceeded the allowed cover width");
  }

  if (Math.abs(nameBlockCenter - dateCenter) > 0.01) {
    validationIssues.push("date was not centered beneath the rendered client name block");
  }

  if (nameFit.fontSize < coords.clientName.minFontSize - 0.01) {
    validationIssues.push("client name font size dropped below the minimum readable size");
  }

  assertCoverFit(validationIssues);

  nameFit.lines.forEach((line, index) => {
    drawTextWithSpacing({
      page,
      text: line,
      x: coords.clientName.x,
      y: coords.clientName.y - index * nameFit.lineHeight,
      font: fonts.clientName,
      fontSize: nameFit.fontSize,
      color: COVER_CLIENT_TEXT_COLOR,
      characterSpacing: coords.clientName.characterSpacing,
    });
  });

  drawTextWithSpacing({
    page,
    text: issueDate,
    x: dateX,
    y: dateY,
    font: fonts.issueDate,
    fontSize: dateFit.fontSize,
    color: COVER_DATE_TEXT_COLOR,
    characterSpacing: coords.issueDate.characterSpacing,
  });
}

export async function personalizeCoverPage(
  pdfDoc: PDFDocument,
  proposalData: ProposalPdfAppendixData,
) {
  if (pdfDoc.getPageCount() === 0) {
    return;
  }

  const page = pdfDoc.getPage(0);
  const [boldFont, regularFont] = await Promise.all([
    pdfDoc.embedFont(StandardFonts.HelveticaBold),
    pdfDoc.embedFont(StandardFonts.Helvetica),
  ]);

  drawRedesignedCoverFields(page, proposalData, COVER_V2_COORDS, {
    clientName: boldFont,
    issueDate: regularFont,
  });
}
