Proposal PDF generation lives here.

Key modules:

- `pdfTypes.ts`: normalized document model
- `pdfAssetService.ts`: branding and proposal-package asset lookup
- `proposalPdfMapper.ts`: converts saved proposal version data into a stable PDF payload
- `proposalPdfGenerator.tsx`: renders the selected template with `@react-pdf/renderer`
- `templates/shortProposalTemplate.tsx`
- `templates/fullProposalTemplate.tsx`
- `templates/sections/`: modular full-template sections
- `pdfExportService.ts`: download/share/open helpers

Phase 5 extends this layer with signed approval rendering by feeding signer identity and signature image data into the same normalized document model before rendering the final signed artifact.

The PDF layer is intentionally decoupled from raw Dexie entities and consumes saved proposal version snapshots instead.
