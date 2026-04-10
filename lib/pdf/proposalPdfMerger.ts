import { PDFDocument } from "pdf-lib";

function toUint8Array(value: ArrayBuffer | Uint8Array) {
  return value instanceof Uint8Array ? value : new Uint8Array(value);
}

export async function mergeProposalWithAppendix(
  basePdfBytes: ArrayBuffer | Uint8Array,
  generatedPageBytes: ArrayBuffer | Uint8Array,
) {
  const mergedDocument = await PDFDocument.create();
  const [baseDocument, appendixDocument] = await Promise.all([
    PDFDocument.load(toUint8Array(basePdfBytes)),
    PDFDocument.load(toUint8Array(generatedPageBytes)),
  ]);
  const basePages = await mergedDocument.copyPages(
    baseDocument,
    baseDocument.getPageIndices(),
  );
  const appendixPages = await mergedDocument.copyPages(
    appendixDocument,
    appendixDocument.getPageIndices(),
  );

  for (const page of [...basePages, ...appendixPages]) {
    mergedDocument.addPage(page);
  }

  return mergedDocument.save();
}
