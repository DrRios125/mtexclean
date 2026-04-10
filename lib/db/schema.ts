import Dexie, { type EntityTable } from "dexie";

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
  RecordSyncState,
  Reminder,
  ServiceLibraryItem,
  Signature,
  StoredFileBlob,
  SyncMetadataRecord,
  SyncQueueItem,
  TermsTemplate,
  User,
  UserProfile,
  Walkthrough,
  WalkthroughArea,
  Workspace,
} from "@/lib/types/entities";

export const DB_NAME = "mtex-field-proposal-app";
export const APP_SETTINGS_ID = "mtex-settings";

export const futureTableNames = [] as const;

export class MTexFieldProposalDatabase extends Dexie {
  users!: EntityTable<User, "id">;
  clients!: EntityTable<Client, "id">;
  contacts!: EntityTable<Contact, "id">;
  locations!: EntityTable<Location, "id">;
  walkthroughs!: EntityTable<Walkthrough, "id">;
  walkthroughAreas!: EntityTable<WalkthroughArea, "id">;
  serviceLibrary!: EntityTable<ServiceLibraryItem, "id">;
  pricingTemplates!: EntityTable<PricingTemplate, "id">;
  proposals!: EntityTable<Proposal, "id">;
  proposalVersions!: EntityTable<ProposalVersion, "id">;
  proposalAddOns!: EntityTable<ProposalAddOn, "id">;
  proposalDeliveries!: EntityTable<ProposalDelivery, "id">;
  termsTemplates!: EntityTable<TermsTemplate, "id">;
  reminders!: EntityTable<Reminder, "id">;
  appSettings!: EntityTable<AppSettings, "id">;
  auditLogs!: EntityTable<AuditLog, "id">;
  storedFiles!: EntityTable<StoredFileBlob, "id">;
  signatures!: EntityTable<Signature, "id">;
  onboardingDetails!: EntityTable<OnboardingDetails, "id">;
  workspaces!: EntityTable<Workspace, "id">;
  userProfiles!: EntityTable<UserProfile, "id">;
  syncQueue!: EntityTable<SyncQueueItem, "id">;
  recordSyncStates!: EntityTable<RecordSyncState, "id">;
  syncMetadata!: EntityTable<SyncMetadataRecord, "id">;

  constructor() {
    super(DB_NAME);

    this.version(1).stores({
      users: "id, email, role, createdAt, updatedAt",
      clients:
        "id, companyName, currentCleaningProvider, referredBy, createdAt, updatedAt",
      contacts: "id, clientId, name, email, isPrimary, createdAt, updatedAt",
      locations:
        "id, clientId, serviceAddress, billingAddress, buildingType, createdAt, updatedAt",
      appSettings: "id, companyName, senderEmail, createdAt, updatedAt",
      auditLogs: "id, entityType, entityId, action, createdAt",
    });

    this.version(2).stores({
      users: "id, email, role, createdAt, updatedAt",
      clients:
        "id, companyName, currentCleaningProvider, referredBy, createdAt, updatedAt",
      contacts: "id, clientId, name, email, isPrimary, createdAt, updatedAt",
      locations:
        "id, clientId, serviceAddress, billingAddress, buildingType, createdAt, updatedAt",
      walkthroughs:
        "id, clientId, locationId, status, proposalDraftId, updatedAt, createdAt",
      walkthroughAreas: "id, walkthroughId, areaType, updatedAt, createdAt",
      serviceLibrary: "id, category, name, pricingSuggestionType, active, updatedAt",
      pricingTemplates:
        "id, buildingType, serviceType, condition, frequency, active, updatedAt",
      appSettings: "id, companyName, senderEmail, createdAt, updatedAt",
      auditLogs: "id, entityType, entityId, action, createdAt",
    });

    this.version(3).stores({
      users: "id, email, role, createdAt, updatedAt",
      clients:
        "id, companyName, currentCleaningProvider, referredBy, createdAt, updatedAt",
      contacts: "id, clientId, name, email, isPrimary, createdAt, updatedAt",
      locations:
        "id, clientId, serviceAddress, billingAddress, buildingType, createdAt, updatedAt",
      walkthroughs:
        "id, clientId, locationId, status, proposalDraftId, updatedAt, createdAt",
      walkthroughAreas: "id, walkthroughId, areaType, updatedAt, createdAt",
      serviceLibrary: "id, category, name, pricingSuggestionType, active, updatedAt",
      pricingTemplates:
        "id, buildingType, serviceType, condition, frequency, active, updatedAt",
      proposals:
        "id, proposalNumber, clientId, locationId, walkthroughId, currentVersionId, status, updatedAt, createdAt",
      proposalVersions:
        "id, proposalId, versionNumber, templateType, proposalLengthType, expirationDate, isLocked, updatedAt, createdAt",
      proposalAddOns:
        "id, proposalVersionId, type, label, includedInClientView, updatedAt, createdAt",
      termsTemplates: "id, type, title, active, updatedAt, createdAt",
      reminders: "id, proposalId, dueDate, completed, updatedAt, createdAt",
      appSettings: "id, companyName, senderEmail, createdAt, updatedAt",
      auditLogs: "id, entityType, entityId, action, createdAt",
    });

    this.version(4).stores({
      users: "id, email, role, createdAt, updatedAt",
      clients:
        "id, companyName, currentCleaningProvider, referredBy, createdAt, updatedAt",
      contacts: "id, clientId, name, email, isPrimary, createdAt, updatedAt",
      locations:
        "id, clientId, serviceAddress, billingAddress, buildingType, createdAt, updatedAt",
      walkthroughs:
        "id, clientId, locationId, status, proposalDraftId, updatedAt, createdAt",
      walkthroughAreas: "id, walkthroughId, areaType, updatedAt, createdAt",
      serviceLibrary: "id, category, name, pricingSuggestionType, active, updatedAt",
      pricingTemplates:
        "id, buildingType, serviceType, condition, frequency, active, updatedAt",
      proposals:
        "id, proposalNumber, clientId, locationId, walkthroughId, currentVersionId, status, updatedAt, createdAt",
      proposalVersions:
        "id, proposalId, versionNumber, templateType, proposalLengthType, expirationDate, isLocked, pdfBlobRef, pdfGeneratedAt, updatedAt, createdAt",
      proposalAddOns:
        "id, proposalVersionId, type, label, includedInClientView, updatedAt, createdAt",
      termsTemplates: "id, type, title, active, updatedAt, createdAt",
      reminders: "id, proposalId, dueDate, completed, updatedAt, createdAt",
      appSettings: "id, companyName, senderEmail, createdAt, updatedAt",
      auditLogs: "id, entityType, entityId, action, createdAt",
      storedFiles:
        "id, kind, proposalId, proposalVersionId, updatedAt, createdAt",
    });

    this.version(5).stores({
      users: "id, email, role, createdAt, updatedAt",
      clients:
        "id, companyName, currentCleaningProvider, referredBy, createdAt, updatedAt",
      contacts: "id, clientId, name, email, isPrimary, createdAt, updatedAt",
      locations:
        "id, clientId, serviceAddress, billingAddress, buildingType, createdAt, updatedAt",
      walkthroughs:
        "id, clientId, locationId, status, proposalDraftId, updatedAt, createdAt",
      walkthroughAreas: "id, walkthroughId, areaType, updatedAt, createdAt",
      serviceLibrary: "id, category, name, pricingSuggestionType, active, updatedAt",
      pricingTemplates:
        "id, buildingType, serviceType, condition, frequency, active, updatedAt",
      proposals:
        "id, proposalNumber, clientId, locationId, walkthroughId, currentVersionId, status, updatedAt, createdAt",
      proposalVersions:
        "id, proposalId, versionNumber, templateType, proposalLengthType, expirationDate, isLocked, pdfBlobRef, pdfGeneratedAt, signedPdfBlobRef, signedPdfGeneratedAt, signedAt, updatedAt, createdAt",
      proposalAddOns:
        "id, proposalVersionId, type, label, includedInClientView, updatedAt, createdAt",
      termsTemplates: "id, type, title, active, updatedAt, createdAt",
      reminders: "id, proposalId, dueDate, completed, updatedAt, createdAt",
      appSettings: "id, companyName, senderEmail, createdAt, updatedAt",
      auditLogs: "id, entityType, entityId, action, createdAt",
      storedFiles:
        "id, kind, proposalId, proposalVersionId, updatedAt, createdAt",
      signatures:
        "id, proposalId, proposalVersionId, signerName, signerEmail, signedAt, createdAt, updatedAt",
      onboardingDetails:
        "id, proposalId, proposalVersionId, preferredStartDate, createdAt, updatedAt",
    });

    this.version(6).stores({
      users:
        "id, email, authUserId, workspaceId, role, isLocalOnly, createdAt, updatedAt",
      clients:
        "id, workspaceId, companyName, currentCleaningProvider, referredBy, createdAt, updatedAt, deletedAt",
      contacts:
        "id, workspaceId, clientId, name, email, isPrimary, createdAt, updatedAt, deletedAt",
      locations:
        "id, workspaceId, clientId, serviceAddress, billingAddress, buildingType, createdAt, updatedAt, deletedAt",
      walkthroughs:
        "id, workspaceId, clientId, locationId, status, proposalDraftId, updatedAt, createdAt, deletedAt",
      walkthroughAreas:
        "id, workspaceId, walkthroughId, areaType, updatedAt, createdAt, deletedAt",
      serviceLibrary:
        "id, workspaceId, category, name, pricingSuggestionType, active, updatedAt, deletedAt",
      pricingTemplates:
        "id, workspaceId, buildingType, serviceType, condition, frequency, active, updatedAt, deletedAt",
      proposals:
        "id, workspaceId, proposalNumber, clientId, locationId, walkthroughId, currentVersionId, status, updatedAt, createdAt, deletedAt",
      proposalVersions:
        "id, workspaceId, proposalId, versionNumber, templateType, proposalLengthType, expirationDate, isLocked, pdfBlobRef, pdfGeneratedAt, signedPdfBlobRef, signedPdfGeneratedAt, signedAt, updatedAt, createdAt, deletedAt",
      proposalAddOns:
        "id, workspaceId, proposalVersionId, type, label, includedInClientView, updatedAt, createdAt, deletedAt",
      termsTemplates:
        "id, workspaceId, type, title, active, updatedAt, createdAt, deletedAt",
      reminders:
        "id, workspaceId, proposalId, dueDate, completed, updatedAt, createdAt, deletedAt",
      appSettings:
        "id, workspaceId, companyName, senderEmail, createdAt, updatedAt",
      auditLogs:
        "id, workspaceId, entityType, entityId, action, createdAt, updatedAt",
      storedFiles:
        "id, kind, proposalId, proposalVersionId, updatedAt, createdAt",
      signatures:
        "id, workspaceId, proposalId, proposalVersionId, signerName, signerEmail, signedAt, createdAt, updatedAt, deletedAt",
      onboardingDetails:
        "id, workspaceId, proposalId, proposalVersionId, preferredStartDate, createdAt, updatedAt, deletedAt",
      workspaces: "id, ownerAuthUserId, name, createdAt, updatedAt",
      userProfiles:
        "id, authUserId, workspaceId, email, role, createdAt, updatedAt",
      syncQueue:
        "id, entityType, entityId, status, operation, workspaceId, nextRetryAt, updatedAt, createdAt",
      recordSyncStates:
        "id, entityType, entityId, status, workspaceId, updatedAt, createdAt",
      syncMetadata: "id, key, workspaceId, updatedAt, createdAt",
    });

    this.version(7).stores({
      users:
        "id, email, authUserId, workspaceId, role, isLocalOnly, createdAt, updatedAt",
      clients:
        "id, workspaceId, companyName, currentCleaningProvider, referredBy, createdAt, updatedAt, deletedAt",
      contacts:
        "id, workspaceId, clientId, name, email, isPrimary, createdAt, updatedAt, deletedAt",
      locations:
        "id, workspaceId, clientId, serviceAddress, billingAddress, buildingType, createdAt, updatedAt, deletedAt",
      walkthroughs:
        "id, workspaceId, clientId, locationId, status, proposalDraftId, updatedAt, createdAt, deletedAt",
      walkthroughAreas:
        "id, workspaceId, walkthroughId, areaType, updatedAt, createdAt, deletedAt",
      serviceLibrary:
        "id, workspaceId, category, name, pricingSuggestionType, active, updatedAt, deletedAt",
      pricingTemplates:
        "id, workspaceId, buildingType, serviceType, condition, frequency, active, updatedAt, deletedAt",
      proposals:
        "id, workspaceId, proposalNumber, clientId, locationId, walkthroughId, currentVersionId, status, updatedAt, createdAt, deletedAt",
      proposalVersions:
        "id, workspaceId, proposalId, versionNumber, templateType, proposalLengthType, expirationDate, isLocked, pdfBlobRef, pdfGeneratedAt, signedPdfBlobRef, signedPdfGeneratedAt, signedAt, updatedAt, createdAt, deletedAt",
      proposalAddOns:
        "id, workspaceId, proposalVersionId, type, label, includedInClientView, updatedAt, createdAt, deletedAt",
      proposalDeliveries:
        "id, workspaceId, proposalId, proposalVersionId, recipientEmail, deliveryMode, status, tokenStatus, sentAt, openedAt, viewedAt, updatedAt, createdAt, deletedAt",
      termsTemplates:
        "id, workspaceId, type, title, active, updatedAt, createdAt, deletedAt",
      reminders:
        "id, workspaceId, proposalId, dueDate, completed, updatedAt, createdAt, deletedAt",
      appSettings:
        "id, workspaceId, companyName, senderEmail, createdAt, updatedAt",
      auditLogs:
        "id, workspaceId, entityType, entityId, action, createdAt, updatedAt",
      storedFiles:
        "id, kind, proposalId, proposalVersionId, updatedAt, createdAt",
      signatures:
        "id, workspaceId, proposalId, proposalVersionId, signerName, signerEmail, signedAt, createdAt, updatedAt, deletedAt",
      onboardingDetails:
        "id, workspaceId, proposalId, proposalVersionId, preferredStartDate, createdAt, updatedAt, deletedAt",
      workspaces: "id, ownerAuthUserId, name, createdAt, updatedAt",
      userProfiles:
        "id, authUserId, workspaceId, email, role, createdAt, updatedAt",
      syncQueue:
        "id, entityType, entityId, status, operation, workspaceId, nextRetryAt, updatedAt, createdAt",
      recordSyncStates:
        "id, entityType, entityId, status, workspaceId, updatedAt, createdAt",
      syncMetadata: "id, key, workspaceId, updatedAt, createdAt",
    });

    this.version(8).stores({
      users:
        "id, email, authUserId, workspaceId, role, isLocalOnly, createdAt, updatedAt",
      clients:
        "id, workspaceId, companyName, currentCleaningProvider, referredBy, createdAt, updatedAt, deletedAt",
      contacts:
        "id, workspaceId, clientId, name, email, isPrimary, createdAt, updatedAt, deletedAt",
      locations:
        "id, workspaceId, clientId, serviceAddress, billingAddress, buildingType, createdAt, updatedAt, deletedAt",
      walkthroughs:
        "id, workspaceId, clientId, locationId, status, proposalDraftId, updatedAt, createdAt, deletedAt",
      walkthroughAreas:
        "id, workspaceId, walkthroughId, areaType, updatedAt, createdAt, deletedAt",
      serviceLibrary:
        "id, workspaceId, category, name, pricingSuggestionType, active, updatedAt, deletedAt",
      pricingTemplates:
        "id, workspaceId, buildingType, serviceType, condition, frequency, active, updatedAt, deletedAt",
      proposals:
        "id, workspaceId, proposalNumber, clientId, locationId, walkthroughId, currentVersionId, status, updatedAt, createdAt, deletedAt",
      proposalVersions:
        "id, workspaceId, proposalId, versionNumber, templateType, proposalLengthType, expirationDate, isLocked, pdfBlobRef, pdfGeneratedAt, signedPdfBlobRef, signedPdfGeneratedAt, signedAt, updatedAt, createdAt, deletedAt",
      proposalAddOns:
        "id, workspaceId, proposalVersionId, type, label, includedInClientView, updatedAt, createdAt, deletedAt",
      proposalDeliveries:
        "id, workspaceId, proposalId, proposalVersionId, recipientEmail, deliveryMode, status, tokenStatus, sentAt, openedAt, viewedAt, signingStartedAt, signedAt, updatedAt, createdAt, deletedAt",
      termsTemplates:
        "id, workspaceId, type, title, active, updatedAt, createdAt, deletedAt",
      reminders:
        "id, workspaceId, proposalId, dueDate, completed, updatedAt, createdAt, deletedAt",
      appSettings:
        "id, workspaceId, companyName, senderEmail, createdAt, updatedAt",
      auditLogs:
        "id, workspaceId, entityType, entityId, action, createdAt, updatedAt",
      storedFiles:
        "id, kind, proposalId, proposalVersionId, updatedAt, createdAt",
      signatures:
        "id, workspaceId, proposalId, proposalVersionId, proposalDeliveryId, source, signerName, signerEmail, signedAt, createdAt, updatedAt, deletedAt",
      onboardingDetails:
        "id, workspaceId, proposalId, proposalVersionId, preferredStartDate, createdAt, updatedAt, deletedAt",
      workspaces: "id, ownerAuthUserId, name, createdAt, updatedAt",
      userProfiles:
        "id, authUserId, workspaceId, email, role, createdAt, updatedAt",
      syncQueue:
        "id, entityType, entityId, status, operation, workspaceId, nextRetryAt, updatedAt, createdAt",
      recordSyncStates:
        "id, entityType, entityId, status, workspaceId, updatedAt, createdAt",
      syncMetadata: "id, key, workspaceId, updatedAt, createdAt",
    });
  }
}
