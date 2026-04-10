import "client-only";

import {
  BASE_PROPOSAL_PDF_MISSING_MESSAGE,
  BASE_PROPOSAL_PDF_PUBLIC_URL,
} from "@/lib/pdf/proposalBasePdf.constants";

export async function loadBaseProposalPdf() {
  const response = await fetch(BASE_PROPOSAL_PDF_PUBLIC_URL, {
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(BASE_PROPOSAL_PDF_MISSING_MESSAGE);
  }

  return new Uint8Array(await response.arrayBuffer());
}
