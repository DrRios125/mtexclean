import "client-only";

import { storedFileService } from "@/lib/services/stored-file-service";

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function blobToDataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Unable to read the saved signature image."));
    reader.readAsDataURL(blob);
  });
}

export const signatureCaptureService = {
  async dataUrlToBlob(dataUrl: string) {
    if (!dataUrl.trim()) {
      throw new Error("Signature image is missing.");
    }

    const response = await fetch(dataUrl);
    return response.blob();
  },

  async saveSignatureCapture(params: {
    proposalId: string;
    proposalVersionId: string;
    proposalNumber: string;
    versionNumber: number;
    dataUrl: string;
    existingRef?: string;
  }) {
    const blob = await this.dataUrlToBlob(params.dataUrl);
    const filename = `${slugify(params.proposalNumber)}-v${params.versionNumber}-signature.png`;

    return storedFileService.saveSignatureImage({
      proposalId: params.proposalId,
      proposalVersionId: params.proposalVersionId,
      filename,
      blob,
      existingRef: params.existingRef,
    });
  },

  async loadSignatureDataUrl(signatureImageRef: string) {
    if (!signatureImageRef) {
      return null;
    }

    const stored = await storedFileService.getFile(signatureImageRef);

    if (!stored) {
      return null;
    }

    return blobToDataUrl(stored.blob);
  },
};
