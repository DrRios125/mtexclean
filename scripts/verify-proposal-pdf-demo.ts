import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { PDFDocument } from "pdf-lib";

import { getProposalPdfAppendixData } from "@/lib/pdf/proposalPdfAppendixData";
import { personalizeCoverPage } from "@/lib/pdf/proposalCoverPersonalization";
import { mergeProposalWithAppendix } from "@/lib/pdf/proposalPdfMerger";
import { buildPremiumClosingPage } from "@/lib/pdf/proposalPremiumClosingPage";

import { proposalPdfDemoPayload } from "./proposal-pdf-demo-payload";

async function main() {
  const expectedFilename = "proposal-mtx-demo-3001-final.pdf";
  const outputDirectory = path.join(process.cwd(), "tmp", "proposal-pdf-demo");
  const outputPath = path.join(outputDirectory, expectedFilename);
  const basePdfPath = path.join(
    process.cwd(),
    "public",
    "proposal-package",
    "Proposal.pdf",
  );
  const appendixData = getProposalPdfAppendixData(proposalPdfDemoPayload);

  await mkdir(outputDirectory, { recursive: true });

  const basePdfBytes = await readFile(basePdfPath);
  const basePdfDocument = await PDFDocument.load(basePdfBytes);

  await personalizeCoverPage(basePdfDocument, appendixData);

  const appendixPdfDocument = await PDFDocument.create();

  await buildPremiumClosingPage(appendixPdfDocument, appendixData);

  const [personalizedBaseBytes, generatedAppendixBytes] = await Promise.all([
    basePdfDocument.save(),
    appendixPdfDocument.save(),
  ]);
  const mergedPdfBytes = await mergeProposalWithAppendix(
    new Uint8Array(personalizedBaseBytes),
    new Uint8Array(generatedAppendixBytes),
  );

  await writeFile(outputPath, mergedPdfBytes);

  const [basePdfTemplateDocument, finalPdfDocument] = await Promise.all([
    PDFDocument.load(basePdfBytes),
    PDFDocument.load(mergedPdfBytes),
  ]);
  const outputBytes = await readFile(outputPath);
  const downloadedPdfDocument = await PDFDocument.load(outputBytes);
  const basePageCount = basePdfTemplateDocument.getPageCount();
  const finalPageCount = finalPdfDocument.getPageCount();
  const appendixPageCount = finalPageCount - basePageCount;

  if (appendixPageCount < 1) {
    throw new Error("Expected the merged PDF to append at least one generated page.");
  }

  if (appendixPageCount > 1) {
    throw new Error(
      "Expected the demo payload to fit on a single premium closing page unless true overflow remained after compaction.",
    );
  }

  for (let index = 0; index < basePageCount; index += 1) {
    const basePage = basePdfTemplateDocument.getPage(index);
    const mergedPage = finalPdfDocument.getPage(index);

    if (
      Math.abs(basePage.getWidth() - mergedPage.getWidth()) > 0.01 ||
      Math.abs(basePage.getHeight() - mergedPage.getHeight()) > 0.01
    ) {
      throw new Error(`Base proposal page ${index + 1} changed during merge.`);
    }
  }

  if (downloadedPdfDocument.getPageCount() !== finalPageCount) {
    throw new Error("Downloaded PDF page count did not match the generated merge result.");
  }

  console.log("Proposal PDF demo verified.");
  console.log(`Base pages: ${basePageCount}`);
  console.log(`Final pages: ${finalPageCount}`);
  console.log(`Appended pages: ${appendixPageCount}`);
  console.log(`Output: ${outputPath}`);
}

main().catch((error) => {
  console.error(
    error instanceof Error ? error.message : "Proposal PDF demo verification failed.",
  );
  process.exitCode = 1;
});
