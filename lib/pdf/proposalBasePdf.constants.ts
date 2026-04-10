export const BASE_PROPOSAL_PDF_SOURCE_PATH =
  "/public/proposal-package/Proposal.pdf";

export const BASE_PROPOSAL_PDF_PUBLIC_URL = "/proposal-package/Proposal.pdf";

export const BASE_PROPOSAL_PDF_MISSING_MESSAGE =
  "Base proposal PDF not found at /public/proposal-package/Proposal.pdf";

export const COVER_V2_COORDS = {
  clientName: {
    x: 292,
    y: 404,
    maxWidth: 258,
    preferredFontSize: 30,
    minFontSize: 19,
    lineGap: 4,
    characterSpacing: 0.35,
  },
  issueDate: {
    yOffsetBelowName: 28,
    fontSize: 11,
    minFontSize: 9.5,
    characterSpacing: 0,
  },
} as const;
