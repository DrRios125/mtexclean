import "client-only";

import { PDFDocument } from "pdf-lib";

import { getProposalPdfAppendixData } from "@/lib/pdf/proposalPdfAppendixData";
import { loadBaseProposalPdf } from "@/lib/pdf/proposalBasePdfClient";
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
  const normalizedBytes = new Uint8Array(mergedPdfBytes.length);

  normalizedBytes.set(mergedPdfBytes);

  return new Blob([normalizedBytes], {
    type: "application/pdf",
  });
}
