import "server-only";

import { Buffer } from "node:buffer";

import { PDFDocument } from "pdf-lib";

import { getProposalPdfAppendixData } from "@/lib/pdf/proposalPdfAppendixData";
import { loadBaseProposalPdf } from "@/lib/pdf/proposalBasePdfServer";
import { personalizeCoverPage } from "@/lib/pdf/proposalCoverPersonalization";
import { mergeProposalWithAppendix } from "@/lib/pdf/proposalPdfMerger";
import { buildPremiumClosingPage } from "@/lib/pdf/proposalPremiumClosingPage";
import type { ProposalPdfDocumentModel } from "@/lib/pdf/pdfTypes";

export async function exportFinalProposalPdf(model: ProposalPdfDocumentModel) {
  const appendixData = getProposalPdfAppendixData(model);
  const basePdfBytes = await loadBaseProposalPdf();
  const basePdfDoc = await PDFDocument.load(basePdfBytes);

  await personalizeCoverPage(basePdfDoc, appendixData);

  const appendixPdfDoc = await PDFDocument.create();

  await buildPremiumClosingPage(appendixPdfDoc, appendixData);

  const [personalizedBaseBytes, generatedPageBytes] = await Promise.all([
    basePdfDoc.save(),
    appendixPdfDoc.save(),
  ]);
  const mergedPdfBytes = await mergeProposalWithAppendix(
    new Uint8Array(personalizedBaseBytes),
    new Uint8Array(generatedPageBytes),
  );

  return Buffer.from(mergedPdfBytes);
}
