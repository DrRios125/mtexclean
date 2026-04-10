Phase 5 signature and approval workflow lives here.

Key modules:

- `signatureTypes.ts`: shared capture payload types
- `signatureCaptureService.ts`: signature image normalization, persistence, and reload helpers
- `signedProposalPdfService.ts`: signed-PDF generation on top of the proposal snapshot PDF layer

The signing flow stores a separate signature image artifact, creates a signature record tied to the proposal version, and generates a distinct signed PDF without overwriting the unsigned PDF.
