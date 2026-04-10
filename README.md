# M-Tex Field Proposal App

Local-first, iPad-first PWA for M-Tex Cleaning walkthrough capture, proposal building, branded proposal preview/export, tablet signature capture, immediate post-approval onboarding handoff, hybrid cloud sync, real proposal delivery, and remote signing from secure client-facing proposal access links.

Phase 6C is implemented. The app now supports:

- Supabase email/password auth with session persistence
- authenticated workspace/profile bootstrap on first successful cloud sign-in
- preserved local/dev auth fallback when Supabase is not configured
- client, contact, location, walkthrough, pricing, and proposal management
- proposal versioning with duplicate and manual lock actions
- saved proposal snapshots for client, contact, location, walkthrough, and brand context
- in-app proposal preview for `Short Proposal` and `Full Proposal`
- branded PDF generation with a dedicated mapper, asset service, templates, and export/share flow
- stored PDF blobs in IndexedDB tied to exact proposal versions
- readiness checks before preview/PDF generation
- audit logging for preview generation, PDF generation/replacement, and export actions
- touch-friendly signature capture on the proposal workspace
- signer identity capture with signer name, optional email, and optional title
- signed PDF generation and storage tied to the exact signed proposal version
- automatic version locking and proposal status transition to `Signed`
- onboarding detail capture immediately after approval
- signed artifact view/download/share actions alongside the unsigned proposal PDF trail
- Dexie-first sync queue and record sync state tracking
- visible global sync status, offline banner, and per-record sync badges
- basic conflict detection with `Keep Local` and `Accept Cloud` resolution actions
- JSON backup export and destructive restore for local recovery
- Supabase SQL schema + RLS foundation for authenticated workspace data
- real proposal delivery records tied to exact proposal versions
- branded email delivery through a provider abstraction
- secure proposal links backed by tokenized public access
- remote client-facing proposal pages that render the delivered snapshot, not live mutable data
- delivery history, resend, copy-link, revoke-link, and open/view tracking foundations
- remote signing from secure proposal links with touch/mouse signature capture
- server-side remote signing eligibility checks tied to the delivered version, not the latest proposal
- signed artifact generation from the exact delivered snapshot with signer identity embedded
- automatic proposal lock + `Signed` status transition after remote approval
- cloud-backed signed artifact download support inside the internal workspace
- remote onboarding capture after approval
- honest delivery event refinement for opened, viewed, signing-started, and signed timestamps
- lightweight follow-up reminder automation for sent, viewed, and expiring proposals
- clearer resend same version vs revised version workflow labels in the proposal workspace

It still intentionally does **not** build dispatch, invoicing, a broader CRM suite, or heavy analytics tooling.

## Tech Stack

- Next.js 16 App Router
- TypeScript
- Tailwind CSS 4
- shadcn/ui
- Dexie.js + dexie-react-hooks
- React Hook Form
- Zod
- Sonner for toasts
- `@react-pdf/renderer` for proposal PDF generation
- `signature_pad` for tablet signature capture
- Supabase Auth / Postgres / private Storage foundation via `@supabase/ssr` and `@supabase/supabase-js`
- Resend-backed email delivery through a provider abstraction

## Run The App

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env.local`.

3. For cloud mode, fill in:

   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `NEXT_PUBLIC_APP_URL` or `APP_URL`
   - `RESEND_API_KEY`
   - `RESEND_FROM_EMAIL`

   Set `NEXT_PUBLIC_LOCAL_DEV_AUTH=true` only if you intentionally want the old local-only fallback.

4. Apply the SQL in:

   - `supabase/migrations/20260407_phase6a_foundation.sql`
   - `supabase/migrations/20260407_phase6b_delivery.sql`
   - `supabase/migrations/20260407_phase6c_remote_signing.sql`

5. Start the development server:

   ```bash
   npm run dev
   ```

6. Open `http://localhost:3000`.

7. In cloud mode, sign in or create the first authenticated account on `/login`.
   In local/dev fallback mode, create the local admin user instead.

8. Build for production when needed:

   ```bash
   npm run build
   npm run start
   ```

## Phase 6A Additions

Phase 6A adds the hybrid local-first cloud foundation:

- `lib/supabase/` for browser, server, and admin Supabase clients
- `lib/auth/authService.ts`, `sessionService.ts`, and `routeGuards.ts`
- `proxy.ts` for auth cookie refresh on protected routes
- `app/api/auth/bootstrap-profile/route.ts` for server-side workspace/profile bootstrap
- `lib/sync/` for the sync queue, engine, connectivity awareness, conflict handling, and context
- `components/sync/` for the global sync pill, offline banner, and per-record sync badges
- `lib/services/backup-restore-service.ts` for JSON backup export and restore
- `lib/repositories/local`, `lib/repositories/cloud`, and `lib/repositories/unified` for the repository layering foundation
- `supabase/migrations/20260407_phase6a_foundation.sql` for Postgres schema and RLS setup

## Phase 6B Additions

Phase 6B adds the real proposal delivery layer on top of the 6A cloud foundation:

- `proposalDeliveries` in Dexie and Supabase for exact-version delivery history
- `app/api/proposals/[proposalId]/deliveries/send` for authenticated server-side sending
- `app/api/proposal-deliveries/[deliveryId]/revoke` for secure-link revocation
- `app/p/[secureToken]` for branded public proposal viewing without app login
- `app/api/public-proposals/[secureToken]/view` for honest proposal view tracking
- `lib/email/` for provider abstraction, branded templates, and Resend-backed sending
- `lib/security/proposalAccessTokenService.ts` for secure token generation and hashing
- `lib/services/proposal-delivery-server-service.ts` for snapshot-safe delivery orchestration
- `lib/services/publicProposalAccessService.ts` for secure token resolution and open/view tracking
- `components/proposals/proposal-send-dialog.tsx` and `proposal-delivery-history.tsx` for send/history UX

## Phase 6C Additions

Phase 6C completes the remote close workflow on top of 6B:

- `app/api/public-proposals/[secureToken]/signing-started` for honest sign-attempt tracking
- `app/api/public-proposals/[secureToken]/sign` for server-side remote approval and signed artifact generation
- `app/api/public-proposals/[secureToken]/onboarding` for post-sign setup capture
- `app/api/proposals/[proposalId]/versions/[versionId]/signed-pdf` for authenticated retrieval of cloud-backed signed artifacts
- `components/public/public-proposal-experience.tsx` for the public review, approve, confirm, and onboarding flow
- `lib/services/remoteProposalSigningReadinessService.ts` for token-safe eligibility checks
- `lib/services/remoteProposalSigningServerService.ts` for remote sign orchestration
- `lib/signatures/serverSignedProposalPdfService.ts` for signed PDF generation from the delivered snapshot model
- `lib/storage/proposalArtifactStorageService.ts` for private Supabase Storage artifact handling
- `lib/automation/proposalFollowupService.ts` for lightweight reminder automation

## How Proposal Delivery Works

Delivery is version-specific and snapshot-specific.

1. The user selects a concrete proposal version in the workspace.
2. `proposalDeliveryReadinessService` checks auth, recipient, scope, pricing, terms, expiration, and stale preview/PDF state.
3. The send route loads the exact saved `proposalVersion` plus its `versionSnapshotJson`.
4. A branded delivery snapshot is generated server-side from that saved version data.
5. A `proposalDeliveries` record is created before the provider call so failed sends still leave a traceable record.
6. The email provider sends attachment, secure link, or both.
7. On success, the delivery record moves to `sent`, the proposal can move from `Draft` to `Sent`, and the public link resolves only that delivered snapshot.

## Email Provider Abstraction

Phase 6B uses a provider abstraction so email sending is not coupled directly to one vendor.

- `lib/email/emailProviderService.ts` selects the active provider
- `lib/email/providers/resend-email-provider.ts` implements the current Resend transport
- `lib/email/emailTemplateService.ts` renders branded HTML + text fallback templates
- `lib/email/proposalEmailService.ts` composes proposal-specific payloads and attachments

The current implementation targets Resend because it keeps server-only sending straightforward for the Next.js App Router stack, while the abstraction keeps later swaps practical.

## Secure Proposal Links

Secure links do not expose internal proposal IDs.

- public URLs use opaque random tokens
- the database stores a hashed token for lookup safety
- each token belongs to one `proposalDeliveries` record and one `proposalVersion`
- resending creates a new delivery record and, when applicable, a new secure token
- earlier links remain active until revoked manually
- after remote signing, token behavior follows signature settings (`remain_viewable` by default, `revoke` if configured)
- revoked or expired links return a graceful branded fallback page

## Public Proposal Snapshot Integrity

Public proposal pages do not render live mutable proposal data.

- each delivery stores `deliverySnapshotJson`
- the public route resolves that saved delivery snapshot, not the current proposal tables
- later edits to client records, pricing, scope, or terms do not silently alter previously delivered public pages
- the same delivery snapshot is also the basis for server-side attachment generation in 6B
- the same delivery snapshot is the basis for the signed artifact generated in 6C

## How Auth Works In 6A

Auth is no longer local-only by default.

- If Supabase environment variables are present, `/login` uses Supabase Auth email/password accounts.
- On the first successful cloud sign-in, the app calls `POST /api/auth/bootstrap-profile` to create or load:
  - `workspaces`
  - `workspace_memberships`
  - `user_profiles`
- The authenticated user is cached into the local `users` table so the rest of the app can keep working from local-first state.
- `proxy.ts` refreshes auth cookies so protected App Router routes can be guarded server-side.
- If Supabase is not configured, the app falls back to the preserved local admin mode for development.

Key files:

- `lib/auth/auth-context.tsx`
- `lib/auth/authService.ts`
- `lib/auth/local-auth-service.ts`
- `lib/auth/sessionService.ts`
- `lib/auth/routeGuards.ts`
- `lib/supabase/client.ts`
- `lib/supabase/server.ts`
- `proxy.ts`

## Local-First + Cloud Architecture

Phase 6A keeps Dexie active as the fast local source of truth for day-to-day field use.

- writes still land locally first
- sync is additive, not a replacement for local storage
- the UI reads from Dexie-backed services and `useLiveQuery`
- cloud sync is handled by the sync engine and queue instead of making every screen wait on the network

Repository layering foundation:

- `lib/repositories/local/` contains Dexie-backed entity repositories
- `lib/repositories/cloud/` contains Supabase-backed entity repositories
- `lib/repositories/unified/` provides local-first repositories that can queue sync work while staying ready for future cloud-aware service refactors

## Sync Strategy

The Phase 6A sync strategy is intentionally simple and explicit:

- local write first
- queue one pending `upsert` or `delete` per record
- push queued changes to Supabase when the device is online and authenticated
- pull remote changes by `updated_at` cursor
- mark each record as `local-only`, `pending-sync`, `synced`, `sync-error`, or `conflict`
- never silently merge obvious local-vs-remote conflicts

Main files:

- `lib/sync/syncTypes.ts`
- `lib/sync/syncQueue.ts`
- `lib/sync/syncEngine.ts`
- `lib/sync/conflictResolver.ts`
- `lib/sync/connectivityService.ts`
- `lib/sync/sync-context.tsx`

## Conflict Handling Strategy

Phase 6A only implements the safe foundation, not collaborative live editing.

- conflicts are detected when both local and remote copies changed since the last successful sync
- the record is marked `conflict`
- the app does not silently overwrite either side
- Settings exposes resolution actions:
  - `Keep Local`
  - `Accept Cloud`

## Backup / Restore Flow

Backup is JSON-based in 6A.

- export creates a local JSON snapshot of core Dexie tables plus stored file blobs
- restore replaces the current local app data after explicit confirmation
- auth accounts and active Supabase sessions are not restored from backup files
- restore clears sync queue and sync metadata so the rebuilt local state can be re-synced deliberately

## Supabase Schema / RLS Notes

The migration uses:

- `workspaces`
- `workspace_memberships`
- `user_profiles`
- workspace-scoped domain tables with `workspace_id`
- `deleted_at`, `synced_at`, and `last_modified_by`
- RLS policies based on workspace membership via `public.app_is_workspace_member(...)`

The cloud tables preserve the existing local text IDs as sync keys and add a separate `cloud_uuid` for stable UUID-based cloud identity. This keeps the current local-first ID model intact while providing a UUID foundation for future integrations.

## Phase 5 Additions

Phase 5 adds the approval and signed-artifact system:

- `Review` and `Preview` workflow inside the proposal workspace
- branded `Short Proposal` and `Full Proposal` PDF templates
- on-screen PDF preview driven from the saved proposal version
- stored generated PDFs referenced from `proposalVersions.pdfBlobRef`
- safe regeneration from version snapshots instead of live mutable master records
- iPad-friendly download/share flow with `navigator.share` fallback to download
- signature readiness checks for current-version eligibility and stale preview/PDF protection
- tablet signing dialog with signer identity fields and touch signature canvas
- signed PDF storage referenced from `proposalVersions.signedPdfBlobRef`
- `signatures` and `onboardingDetails` tables for approval and handoff records
- automatic proposal transition to `Signed` and version locking on approval

New PDF-focused modules:

- `lib/pdf/pdfTypes.ts`
- `lib/pdf/pdfAssetService.ts`
- `lib/pdf/proposalPdfMapper.ts`
- `lib/pdf/proposalPdfGenerator.tsx`
- `lib/pdf/templates/`
- `lib/pdf/pdfExportService.ts`
- `lib/services/proposal-pdf-service.ts`
- `lib/services/proposalPdfReadinessService.ts`

New signature-focused modules:

- `lib/signatures/signatureTypes.ts`
- `lib/signatures/signatureCaptureService.ts`
- `lib/signatures/signedProposalPdfService.ts`
- `lib/services/proposal-signing-service.ts`
- `lib/services/proposalSignatureReadinessService.ts`
- `lib/services/onboarding-details-service.ts`

## Dexie Schema Organization

Primary schema files:

- `lib/db/schema.ts`
- `lib/db/dexie.ts`
- `lib/db/seeds.ts`

Implemented tables:

- `users`
- `clients`
- `contacts`
- `locations`
- `walkthroughs`
- `walkthroughAreas`
- `serviceLibrary`
- `pricingTemplates`
- `proposals`
- `proposalVersions`
- `proposalAddOns`
- `proposalDeliveries`
- `termsTemplates`
- `reminders`
- `appSettings`
- `auditLogs`
- `storedFiles`
- `signatures`
- `onboardingDetails`
- `workspaces`
- `userProfiles`
- `syncQueue`
- `recordSyncStates`
- `syncMetadata`

Current data access pattern:

- repositories encapsulate IndexedDB reads and writes
- services own business rules, numbering, scope generation, pricing, validation, and audit logging
- route and client components consume services through `useLiveQuery`, form handlers, and local UI state

Important Phase 3 service files:

- `lib/services/walkthrough-service.ts`
- `lib/services/proposal-service.ts`
- `lib/services/proposal-version-service.ts`
- `lib/services/proposal-status-service.ts`
- `lib/services/proposal-number-service.ts`
- `lib/services/scope-generation-service.ts`
- `lib/services/terms-template-service.ts`
- `lib/services/reminder-service.ts`

## How Walkthroughs Are Stored

Walkthroughs remain local Dexie records backed by:

- `walkthroughs`: one record per site visit / pricing draft
- `walkthroughAreas`: area-level capture rows linked by `walkthroughId`

Each walkthrough stores:

- linked `clientId` and `locationId`
- field overrides such as building type, square footage, provider, and referral source
- inspection fields like condition, frequency, and notes
- serialized pricing draft JSON for the manual quote builder
- serialized pricing assistant snapshot JSON for internal guidance
- `proposalDraftId` when a proposal has been created from that walkthrough
- status: `Draft` or `Ready for Proposal`

Main files:

- `components/walkthroughs/walkthrough-workspace-screen.tsx`
- `components/walkthroughs/walkthrough-list-screen.tsx`

## How Proposal Numbering Works

Proposal numbering is local and sequential.

- Numbers are generated from existing proposal records.
- Format is `MTX-1001`, `MTX-1002`, and so on.
- The number is assigned when the proposal record is created.
- Deleted numbers are not reused because the next number always advances from the highest existing suffix.

Main file:

- `lib/services/proposal-number-service.ts`

## How Proposal Versioning Works

Every proposal has one or more proposal versions.

- `proposals.currentVersionId` points to the latest working version.
- `versionNumber` starts at `1`.
- duplicating a version copies its scope, pricing, terms snapshot, and add-ons into a new editable version
- locked versions are read-only in the builder
- status stays on the proposal record, not only the version
- PDF output is tied to a specific version, not the proposal record as a whole

Each `proposalVersion` now also stores:

- `versionSnapshotJson`
- `previewSnapshotJson`
- `pdfBlobRef`
- `pdfGeneratedAt`
- `signedPdfBlobRef`
- `signedPdfGeneratedAt`
- `signerNameSnapshot`
- `signerEmailSnapshot`
- `signedAt`

Main files:

- `lib/services/proposal-service.ts`
- `lib/services/proposal-version-service.ts`
- `components/proposals/proposal-workspace-screen.tsx`

## How Remote Signing Works

Remote signing is delivery-specific and snapshot-specific.

1. A secure public link resolves to one `proposalDeliveries` record.
2. That delivery record points to one exact `proposalVersion`.
3. The public page renders `deliverySnapshotJson`, not live mutable proposal tables.
4. `remoteProposalSigningReadinessService` checks token activity, proposal status, current-version eligibility, lock state, proposal expiration, and remote-signing settings.
5. The public signing form collects signer identity plus the signature pad image.
6. `remoteProposalSigningServerService` validates the token again on the server before approving anything.
7. The signature image and signed PDF are stored as private proposal artifacts in Supabase Storage.
8. The signed PDF is generated from the exact delivered snapshot model, then overlaid with signer identity and the captured signature.
9. The proposal moves to `Signed`, the version locks automatically, and onboarding capture can continue immediately from the public flow.

## Remote Signing Eligibility

Remote signing is intentionally conservative:

- the secure token must still be active
- the delivery must resolve to an exact saved proposal snapshot
- the delivered version must still be the active current version
- the proposal status must still be `Draft` or `Sent`
- the version cannot already be locked or signed
- the proposal cannot be past its expiration date unless settings explicitly allow it
- remote signing can be disabled globally from signature settings JSON

If any check fails, the public page stays readable but the approval action is blocked with a branded explanation.

## Signed Artifact Storage

Signed artifacts are now split cleanly between local and cloud contexts:

- tablet-signed artifacts created inside the internal app still work through local Dexie stored files
- remote-signed artifacts are uploaded to private Supabase Storage through `proposalArtifactStorageService`
- `proposalVersions.signedPdfBlobRef` can now point to either a local Dexie file id or a cloud storage reference
- the internal workspace resolves cloud-backed signed artifacts through an authenticated server route instead of exposing storage directly

This keeps local-first performance for field signing while making remote approvals durable and shareable across synced devices.

## Resend + Revision Flow

The workspace now distinguishes between:

- `Send Proposal` for the first delivery of a version
- `Resend Same Version` when re-sending the exact delivered version
- `Send Revised Version` when a newer proposal version is being sent after earlier delivery history

Important rules:

- re-sending creates a new delivery record
- revised proposals must be sent from a new duplicated version
- signed versions remain locked and must be duplicated into a new draft before changes
- previous delivered links continue to resolve their original delivered snapshot unless revoked manually

## Follow-Up Automation

Phase 6C adds lightweight reminder automation, not a CRM campaign system.

Current rules:

- after a proposal has been sent for the configured number of days without signature, create a follow-up reminder
- when a proposal is within the configured expiration-warning window, create an expiration reminder
- after a proposal has been viewed remotely for the configured number of days without signature, create a follow-up reminder

The defaults live inside `deliverySettingsJson`, and the dashboard/workspace can run the check without blocking the local-first workflow.

## How Scope Generation Works

Scope generation is editable by design.

Inputs:

- walkthrough record
- walkthrough areas
- service library selections
- selected proposal type
- selected add-ons
- frequency
- client-facing notes

Outputs:

- `scopeSummary`
- editable structured sections stored in `scopeStructuredJson`

The generator creates a professional starting point, but the proposal builder always allows manual section edits, reordering, bullet add/remove, and full regeneration with confirmation.

Main file:

- `lib/services/scope-generation-service.ts`

## How Terms Snapshots Work

Proposal integrity does **not** rely only on `termsTemplateId`.

Each `proposalVersion` stores:

- `termsTemplateId`
- `termsTitleSnapshot`
- `termsBodySnapshot`

That means:

- the version remembers which master template it came from
- the actual proposal text is preserved even if the master template changes later
- older versions remain historically correct for later PDF output

Terms rendering in the proposal PDF system preserves:

- paragraph spacing
- basic heading and subheading structure
- list-style blocks
- multi-page terms flow in the full PDF template

## How Proposal PDF Generation Works

PDF generation is intentionally separated from UI state and raw Dexie records.

1. `proposalPdfReadinessService` validates the saved version before preview or export.
2. `proposalVersionService.ensureVersionSnapshot()` guarantees the version has a stable source snapshot.
3. `proposalPdfMapper` converts the saved proposal version into a normalized client-facing document model.
4. `proposalPdfGenerator` renders either the short or full template with `@react-pdf/renderer`.
5. `storedFileService` saves the generated blob in IndexedDB and `proposalVersions.pdfBlobRef` points to it.
6. `pdfExportService` handles download/share/open behavior on-device.

The PDF is never rendered directly from live client/location/settings records.

## How Signature Capture Works

1. `proposalSignatureReadinessService` confirms the selected version is the current unlocked `Draft` or `Sent` version and that the preview/PDF is not stale.
2. The signing dialog captures signer identity plus the touch signature canvas on-device with `signature_pad`.
3. `signatureCaptureService` stores the signature image as a dedicated local artifact in `storedFiles`.
4. `signedProposalPdfService` renders a signed PDF from the exact saved proposal version snapshot and embeds the signer block.
5. `proposalSigningService` saves the signature record, stores the signed PDF, locks the version, and moves the proposal status to `Signed`.

The unsigned PDF is preserved if it already exists. The signed PDF is a separate artifact, not an overwrite of the unsigned version.

## How Signed Versions Are Locked

- only the current unlocked `Draft` or `Sent` version can be signed
- signing automatically locks that version and blocks editing everywhere in the builder
- future revisions require duplicating the signed version into a new editable draft
- the original signed version stays intact with its signed artifact, signature record, and onboarding notes

## How Onboarding Capture Works

- after a successful signature, the app opens a lightweight onboarding dialog immediately
- onboarding stores `preferredStartDate`, `alarmEntryNotes`, and `specialInstructions`
- onboarding details are tied to both the proposal and the exact signed version
- the summary is visible later in the proposal workspace for handoff reference

## Status Rules

- `Draft` and `Sent` proposals can move into the signing workflow if readiness passes
- signing transitions the proposal to `Signed`
- signed versions are locked automatically
- `Signed`, `Scheduled`, and `Lost` proposals cannot be re-signed directly

## How Snapshot Integrity Is Preserved

Historical proposal integrity is protected through saved version snapshots.

- proposal scope, pricing, add-ons, and terms already live on the proposal version
- `versionSnapshotJson` captures client, contact, location, walkthrough, and brand context
- preview/PDF generation reads from that version snapshot model, not from live mutable master records
- older versions can still generate previews/PDFs even when locked
- signed PDFs are generated from that same saved version snapshot after signature capture
- generating a new unsigned PDF can replace the unsigned blob reference without reopening the version for editing

For pre-Phase-4 data, the snapshot is captured the first time a saved version is generated or resaved after this upgrade.

## Short vs Full Templates

`Short Proposal`

- close-now, fast delivery format
- typically 1 to 2 pages
- emphasizes proposal summary, pricing, timing, and a compact approval placeholder

`Full Proposal`

- premium multi-page presentation format
- includes cover, introduction, tailored scope, pricing, full terms, and final approval placeholder
- designed to align with M-Tex branding without degrading into an invoice-style estimate sheet

Main files:

- `lib/services/terms-template-service.ts`
- `components/proposals/proposal-workspace-screen.tsx`

## How Service Library Works

The service library is still managed from Settings.

Each service includes:

- category
- name
- default description
- default scope bullet
- pricing suggestion type
- default pricing hints JSON
- active flag

In Phase 3 it now feeds proposal scope generation in addition to walkthrough pricing support.

Main files:

- `components/settings/service-library-manager.tsx`
- `lib/repositories/service-library-repository.ts`
- `lib/services/service-library-service.ts`

## How Pricing Templates Work

Pricing templates are still internal guidance only.

Each template includes:

- building type
- service type
- condition
- frequency
- square footage range
- estimated hours
- target margin
- recommended price range
- notes
- active flag

In Phase 3 they continue guiding walkthrough pricing and proposal pricing review, but they still do not auto-generate final client pricing.

Main files:

- `components/settings/pricing-template-manager.tsx`
- `lib/repositories/pricing-template-repository.ts`
- `lib/services/pricing-template-service.ts`

## How Reminders Work

Reminders are lightweight proposal follow-ups, not a full CRM.

Each reminder stores:

- `proposalId`
- `dueDate`
- `note`
- `completed`

They appear in:

- the proposal reminders tab
- proposal list badges
- dashboard summary cards

Main files:

- `lib/services/reminder-service.ts`
- `lib/repositories/reminder-repository.ts`
- `components/proposals/proposal-workspace-screen.tsx`

## Seed Data

Seed bootstrap runs locally through `lib/db/seeds.ts`.

Current seed data includes:

- default M-Tex app settings
- 3 sample clients
- sample contacts
- sample locations
- sample walkthroughs in `Draft` and `Ready for Proposal`
- sample walkthrough areas
- sample service library entries
- sample pricing templates
- default recurring and one-time/project terms templates
- sample proposals linked to walkthroughs
- sample proposal version history
- one seeded full proposal version
- one seeded short proposal version
- seeded add-on examples
- longer headed recurring terms content for multi-page PDF rendering
- sample reminders
- sample audit log entries

The admin user is still created through first-run setup rather than seed data.

## Branding & Proposal Assets

The PDF asset service looks in:

- `public/branding/`
- `public/proposal-package/`

Current asset handling:

- logo candidates default to `public/branding/logo.png`
- the mark candidate defaults to `public/branding/mtx-mark.svg`
- proposal-package images are resolved from common filenames such as `cover.*`, `intro.*`, and `section.*`
- missing images degrade gracefully to branded color treatments instead of breaking preview or PDF output

App settings still support:

- company name
- sender email
- footer text
- primary brand color
- secondary brand color
- logo reference
- proposal defaults JSON

## Beyond Phase 6

Still intentionally out of scope:

- dispatch and route scheduling
- invoicing or payment collection
- full CRM pipeline expansion
- advanced delivery analytics
- visual automation builders
- deeper role-based authorization beyond the current foundation

## Project Structure

```text
app/
  (auth)/login
  (app)/dashboard
  (app)/clients
  (app)/contacts
  (app)/locations
  (app)/walkthroughs
  (app)/proposals
  (app)/settings

components/
  auth/
  clients/
  contacts/
  dashboard/
  layout/
  locations/
  proposals/
  settings/
  shared/
  walkthroughs/
  ui/

hooks/

lib/
  auth/
  db/
  pdf/
  repositories/
  services/
  types/
  utils/
  validators/
  proposals/
  email/
  signatures/
```

## Verification

Validated locally with:

```bash
npm run lint
npm run build
```
