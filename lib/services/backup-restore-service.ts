"use client";

import { z } from "zod";

import { db } from "@/lib/db/dexie";
import { auditLogService } from "@/lib/services/audit-log-service";
import { syncQueueService } from "@/lib/sync/syncQueue";
import type {
  AppSettings,
  AuditLog,
  Client,
  Contact,
  Location,
  OnboardingDetails,
  PricingTemplate,
  Proposal,
  ProposalAddOn,
  ProposalDelivery,
  ProposalVersion,
  Reminder,
  ServiceLibraryItem,
  Signature,
  StoredFileBlob,
  TermsTemplate,
  Walkthrough,
  WalkthroughArea,
} from "@/lib/types/entities";
import { nowIso } from "@/lib/utils/dates";

const backupSchema = z.object({
  version: z.union([
    z.literal("phase-6a-backup-v1"),
    z.literal("phase-6b-backup-v1"),
    z.literal("phase-6c-backup-v1"),
  ]),
  exportedAt: z.string(),
  data: z.object({
    appSettings: z.array(z.any()),
    clients: z.array(z.any()),
    contacts: z.array(z.any()),
    locations: z.array(z.any()),
    walkthroughs: z.array(z.any()),
    walkthroughAreas: z.array(z.any()),
    serviceLibrary: z.array(z.any()),
    pricingTemplates: z.array(z.any()),
    proposals: z.array(z.any()),
    proposalVersions: z.array(z.any()),
    proposalAddOns: z.array(z.any()),
    proposalDeliveries: z.array(z.any()),
    termsTemplates: z.array(z.any()),
    reminders: z.array(z.any()),
    signatures: z.array(z.any()),
    onboardingDetails: z.array(z.any()),
    auditLogs: z.array(z.any()),
    storedFiles: z.array(z.any()),
  }),
});

async function blobToDataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Unable to read a stored file for backup."));
    reader.readAsDataURL(blob);
  });
}

async function dataUrlToBlob(dataUrl: string) {
  const response = await fetch(dataUrl);
  return response.blob();
}

async function serializeStoredFiles(files: StoredFileBlob[]) {
  return Promise.all(
    files.map(async (file) => ({
      ...file,
      blobDataUrl: await blobToDataUrl(file.blob),
    })),
  );
}

async function hydrateStoredFiles(
  files: Array<Omit<StoredFileBlob, "blob"> & { blobDataUrl: string }>,
) {
  return Promise.all(
    files.map(async (file) => ({
      ...file,
      blob: await dataUrlToBlob(file.blobDataUrl),
    })),
  );
}

type BackupPayload = {
  version: "phase-6a-backup-v1" | "phase-6b-backup-v1" | "phase-6c-backup-v1";
  exportedAt: string;
  data: {
    appSettings: AppSettings[];
    clients: Client[];
    contacts: Contact[];
    locations: Location[];
    walkthroughs: Walkthrough[];
    walkthroughAreas: WalkthroughArea[];
    serviceLibrary: ServiceLibraryItem[];
    pricingTemplates: PricingTemplate[];
    proposals: Proposal[];
    proposalVersions: ProposalVersion[];
    proposalAddOns: ProposalAddOn[];
    proposalDeliveries: ProposalDelivery[];
    termsTemplates: TermsTemplate[];
    reminders: Reminder[];
    signatures: Signature[];
    onboardingDetails: OnboardingDetails[];
    auditLogs: AuditLog[];
    storedFiles: Array<Omit<StoredFileBlob, "blob"> & { blobDataUrl: string }>;
  };
};

export const backupRestoreService = {
  async exportBackup() {
    const [
      appSettings,
      clients,
      contacts,
      locations,
      walkthroughs,
      walkthroughAreas,
      serviceLibrary,
      pricingTemplates,
      proposals,
      proposalVersions,
      proposalAddOns,
      proposalDeliveries,
      termsTemplates,
      reminders,
      signatures,
      onboardingDetails,
      auditLogs,
      storedFiles,
    ] = await Promise.all([
      db.appSettings.toArray(),
      db.clients.toArray(),
      db.contacts.toArray(),
      db.locations.toArray(),
      db.walkthroughs.toArray(),
      db.walkthroughAreas.toArray(),
      db.serviceLibrary.toArray(),
      db.pricingTemplates.toArray(),
      db.proposals.toArray(),
      db.proposalVersions.toArray(),
      db.proposalAddOns.toArray(),
      db.proposalDeliveries.toArray(),
      db.termsTemplates.toArray(),
      db.reminders.toArray(),
      db.signatures.toArray(),
      db.onboardingDetails.toArray(),
      db.auditLogs.toArray(),
      db.storedFiles.toArray(),
    ]);

    const payload: BackupPayload = {
      version: "phase-6c-backup-v1",
      exportedAt: nowIso(),
      data: {
        appSettings,
        clients,
        contacts,
        locations,
        walkthroughs,
        walkthroughAreas,
        serviceLibrary,
        pricingTemplates,
        proposals,
        proposalVersions,
        proposalAddOns,
        proposalDeliveries,
        termsTemplates,
        reminders,
        signatures,
        onboardingDetails,
        auditLogs,
        storedFiles: await serializeStoredFiles(storedFiles),
      },
    };

    await auditLogService.record({
      entityType: "backup",
      entityId: "local-backup",
      action: "backup-exported",
      details: {
        summary: "Exported a local JSON backup.",
        recordCount:
          clients.length +
          contacts.length +
          locations.length +
          walkthroughs.length +
          proposals.length,
      },
    });

    return new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
  },

  async parseBackupFile(file: File) {
    const text = await file.text();
    const parsed = JSON.parse(text) as unknown;
    return backupSchema.parse(parsed) as BackupPayload;
  },

  async restoreBackup(payload: BackupPayload) {
    const hydratedStoredFiles = await hydrateStoredFiles(payload.data.storedFiles);

    await syncQueueService.withTrackingPaused(async () => {
      await db.transaction(
        "rw",
        [
          db.appSettings,
          db.clients,
          db.contacts,
          db.locations,
          db.walkthroughs,
          db.walkthroughAreas,
          db.serviceLibrary,
          db.pricingTemplates,
          db.proposals,
          db.proposalVersions,
          db.proposalAddOns,
          db.proposalDeliveries,
          db.termsTemplates,
          db.reminders,
          db.signatures,
          db.onboardingDetails,
          db.auditLogs,
          db.storedFiles,
          db.syncQueue,
          db.recordSyncStates,
          db.syncMetadata,
        ],
        async () => {
          await Promise.all([
            db.appSettings.clear(),
            db.clients.clear(),
            db.contacts.clear(),
            db.locations.clear(),
            db.walkthroughs.clear(),
            db.walkthroughAreas.clear(),
            db.serviceLibrary.clear(),
            db.pricingTemplates.clear(),
            db.proposals.clear(),
            db.proposalVersions.clear(),
            db.proposalAddOns.clear(),
            db.proposalDeliveries.clear(),
            db.termsTemplates.clear(),
            db.reminders.clear(),
            db.signatures.clear(),
            db.onboardingDetails.clear(),
            db.auditLogs.clear(),
            db.storedFiles.clear(),
            db.syncQueue.clear(),
            db.recordSyncStates.clear(),
            db.syncMetadata.clear(),
          ]);

          await Promise.all([
            db.appSettings.bulkPut(payload.data.appSettings),
            db.clients.bulkPut(payload.data.clients),
            db.contacts.bulkPut(payload.data.contacts),
            db.locations.bulkPut(payload.data.locations),
            db.walkthroughs.bulkPut(payload.data.walkthroughs),
            db.walkthroughAreas.bulkPut(payload.data.walkthroughAreas),
            db.serviceLibrary.bulkPut(payload.data.serviceLibrary),
            db.pricingTemplates.bulkPut(payload.data.pricingTemplates),
            db.proposals.bulkPut(payload.data.proposals),
            db.proposalVersions.bulkPut(payload.data.proposalVersions),
            db.proposalAddOns.bulkPut(payload.data.proposalAddOns),
            db.proposalDeliveries.bulkPut(payload.data.proposalDeliveries),
            db.termsTemplates.bulkPut(payload.data.termsTemplates),
            db.reminders.bulkPut(payload.data.reminders),
            db.signatures.bulkPut(payload.data.signatures),
            db.onboardingDetails.bulkPut(payload.data.onboardingDetails),
            db.auditLogs.bulkPut(payload.data.auditLogs),
            db.storedFiles.bulkPut(hydratedStoredFiles),
          ]);
        },
      );
    });

    await auditLogService.record({
      entityType: "backup",
      entityId: "local-backup",
      action: "backup-imported",
      details: {
        summary: "Imported a JSON backup file for local restore.",
      },
    });
    await auditLogService.record({
      entityType: "backup",
      entityId: "local-backup",
      action: "restore-completed",
      details: {
        summary: "Restored local data from a JSON backup.",
      },
    });
  },
};
