import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";

import {
  BASE_PROPOSAL_PDF_MISSING_MESSAGE,
} from "@/lib/pdf/proposalBasePdf.constants";

export async function loadBaseProposalPdf() {
  const filePath = path.join(
    process.cwd(),
    "public",
    "proposal-package",
    "Proposal.pdf",
  );

  try {
    return new Uint8Array(await readFile(filePath));
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "ENOENT"
    ) {
      throw new Error(BASE_PROPOSAL_PDF_MISSING_MESSAGE);
    }

    throw error;
  }
}
