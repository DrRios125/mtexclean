import "client-only";

export const pdfExportService = {
  downloadBlob(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = filename;
    link.rel = "noopener";
    link.click();

    window.setTimeout(() => URL.revokeObjectURL(url), 2_000);
  },

  async shareBlob(blob: Blob, filename: string) {
    const file = new File([blob], filename, {
      type: blob.type || "application/pdf",
    });

    if (
      typeof navigator === "undefined" ||
      !("share" in navigator) ||
      !("canShare" in navigator)
    ) {
      return false;
    }

    try {
      const sharePayload = {
        files: [file],
        title: filename,
      };

      if (!(navigator as Navigator & { canShare?: (data: ShareData) => boolean }).canShare?.(sharePayload)) {
        return false;
      }

      await navigator.share(sharePayload);
      return true;
    } catch {
      return false;
    }
  },

  openBlob(blob: Blob) {
    const url = URL.createObjectURL(blob);
    return url;
  },
};
