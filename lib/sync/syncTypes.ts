import type { SyncEntityType, SyncOperation, SyncStatus } from "@/lib/types/entities";

export interface SyncEntityConfig {
  entityType: SyncEntityType;
  label: string;
  localTableName: SyncEntityType;
  cloudTableName: string;
}

export interface SyncSummary {
  localOnly: number;
  pending: number;
  synced: number;
  failed: number;
  conflicts: number;
}

export interface SyncRuntimeContext {
  canSync: boolean;
  workspaceId: string;
  authUserId: string;
}

export interface SyncConflictResolutionInput {
  entityType: SyncEntityType;
  entityId: string;
}

export interface SyncMetadataValue {
  [key: string]: unknown;
}

export const syncEntityConfigs: Record<SyncEntityType, SyncEntityConfig> = {
  clients: {
    entityType: "clients",
    label: "Clients",
    localTableName: "clients",
    cloudTableName: "clients",
  },
  contacts: {
    entityType: "contacts",
    label: "Contacts",
    localTableName: "contacts",
    cloudTableName: "contacts",
  },
  locations: {
    entityType: "locations",
    label: "Locations",
    localTableName: "locations",
    cloudTableName: "locations",
  },
  walkthroughs: {
    entityType: "walkthroughs",
    label: "Walkthroughs",
    localTableName: "walkthroughs",
    cloudTableName: "walkthroughs",
  },
  walkthroughAreas: {
    entityType: "walkthroughAreas",
    label: "Walkthrough Areas",
    localTableName: "walkthroughAreas",
    cloudTableName: "walkthrough_areas",
  },
  proposals: {
    entityType: "proposals",
    label: "Proposals",
    localTableName: "proposals",
    cloudTableName: "proposals",
  },
  proposalVersions: {
    entityType: "proposalVersions",
    label: "Proposal Versions",
    localTableName: "proposalVersions",
    cloudTableName: "proposal_versions",
  },
  proposalAddOns: {
    entityType: "proposalAddOns",
    label: "Proposal Add-Ons",
    localTableName: "proposalAddOns",
    cloudTableName: "proposal_add_ons",
  },
  proposalDeliveries: {
    entityType: "proposalDeliveries",
    label: "Proposal Deliveries",
    localTableName: "proposalDeliveries",
    cloudTableName: "proposal_deliveries",
  },
  termsTemplates: {
    entityType: "termsTemplates",
    label: "Terms Templates",
    localTableName: "termsTemplates",
    cloudTableName: "terms_templates",
  },
  reminders: {
    entityType: "reminders",
    label: "Reminders",
    localTableName: "reminders",
    cloudTableName: "reminders",
  },
  signatures: {
    entityType: "signatures",
    label: "Signatures",
    localTableName: "signatures",
    cloudTableName: "signatures",
  },
  onboardingDetails: {
    entityType: "onboardingDetails",
    label: "Onboarding Details",
    localTableName: "onboardingDetails",
    cloudTableName: "onboarding_details",
  },
  appSettings: {
    entityType: "appSettings",
    label: "App Settings",
    localTableName: "appSettings",
    cloudTableName: "app_settings",
  },
  auditLogs: {
    entityType: "auditLogs",
    label: "Audit Logs",
    localTableName: "auditLogs",
    cloudTableName: "audit_logs",
  },
};

export const syncEntityTypes = Object.keys(syncEntityConfigs) as SyncEntityType[];
export const activeSyncEntityTypes = syncEntityTypes.filter(
  (entityType) => entityType !== "auditLogs",
);

export const syncStatusLabels: Record<SyncStatus, string> = {
  "local-only": "Local Only",
  "pending-sync": "Pending Sync",
  synced: "Synced",
  "sync-error": "Sync Error",
  conflict: "Conflict",
};

export const syncOperationLabels: Record<SyncOperation, string> = {
  upsert: "Save",
  delete: "Delete",
};
