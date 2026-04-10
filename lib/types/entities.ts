export type UserRole = "admin" | "sales" | "operations";
export type AuthMode = "cloud" | "local-dev";
export type WalkthroughStatus = "Draft" | "Ready for Proposal";
export type WalkthroughCondition = "Light" | "Medium" | "Heavy";
export type WalkthroughFrequency =
  | "1x Weekly"
  | "2x Weekly"
  | "3x Weekly"
  | "5x Weekly"
  | "Daily"
  | "Weekly"
  | "Biweekly"
  | "Monthly"
  | "Custom";
export type WalkthroughAreaType =
  | "Offices"
  | "Restrooms"
  | "Breakrooms"
  | "Warehouse"
  | "Lobby"
  | "Other";
export type PricingSuggestionType =
  | "flat"
  | "range"
  | "per-square-foot"
  | "hours-based"
  | "custom";
export type DiscountType = "fixed" | "percent";
export type ProposalStatus = "Draft" | "Sent" | "Signed" | "Scheduled" | "Lost";
export type ProposalTemplateType =
  | "Recurring Janitorial"
  | "One-Time Specialty"
  | "Post-Construction"
  | "Specialty / Custom";
export type ProposalLengthType = "Short Proposal" | "Full Proposal";
export type TermsTemplateType = "recurring" | "one-time/project";
export type SignatureMethod = "tablet-signature-pad" | "remote-signature-pad";
export type SignatureSource = "tablet" | "remote";
export type StoredFileKind =
  | "proposal-pdf"
  | "proposal-signed-pdf"
  | "proposal-signature-image";
export type ProposalDeliveryMode =
  | "attachment_only"
  | "secure_link_only"
  | "attachment_and_link";
export type ProposalDeliveryTokenStatus = "active" | "revoked" | "expired";
export type ProposalDeliveryStatus =
  | "pending"
  | "sent"
  | "failed"
  | "opened"
  | "viewed"
  | "signing_started"
  | "signed";
export type SyncStatus =
  | "local-only"
  | "pending-sync"
  | "synced"
  | "sync-error"
  | "conflict";
export type SyncOperation = "upsert" | "delete";
export type SyncQueueStatus = "pending" | "processing" | "failed";
export type SyncEntityType =
  | "clients"
  | "contacts"
  | "locations"
  | "walkthroughs"
  | "walkthroughAreas"
  | "proposals"
  | "proposalVersions"
  | "proposalAddOns"
  | "proposalDeliveries"
  | "termsTemplates"
  | "reminders"
  | "signatures"
  | "onboardingDetails"
  | "appSettings"
  | "auditLogs";

export interface BaseEntity {
  id: string;
  createdAt: string;
  updatedAt: string;
  workspaceId?: string;
  ownerUserId?: string;
  lastModifiedBy?: string;
  deletedAt?: string;
  lastSyncedAt?: string;
}

export interface User extends BaseEntity {
  email: string;
  passwordHash: string;
  name: string;
  role: UserRole;
  authUserId: string;
  isLocalOnly: boolean;
  lastLoginAt: string;
}

export interface Client extends BaseEntity {
  companyName: string;
  currentCleaningProvider: string;
  referredBy: string;
  notes: string;
}

export interface Contact extends BaseEntity {
  clientId: string;
  name: string;
  title: string;
  phone: string;
  email: string;
  isPrimary: boolean;
}

export interface Location extends BaseEntity {
  clientId: string;
  serviceAddress: string;
  billingAddress: string;
  buildingType: string;
  squareFootage: number | null;
  notes: string;
}

export interface Walkthrough extends BaseEntity {
  clientId: string;
  locationId: string;
  proposalDraftId: string;
  status: WalkthroughStatus;
  conditionOverall: WalkthroughCondition | "";
  buildingType: string;
  squareFootage: number | null;
  currentCleaningProvider: string;
  referredBy: string;
  frequencyType: WalkthroughFrequency | "";
  frequencyCustom: string;
  generalNotes: string;
  internalNotes: string;
  clientFacingNotes: string;
  pricingNotes: string;
  pricingDraftJson: string;
  pricingAssistantJson: string;
}

export interface WalkthroughArea extends BaseEntity {
  walkthroughId: string;
  areaType: WalkthroughAreaType;
  count: number | null;
  floorType: string;
  notes: string;
}

export interface ServiceLibraryItem extends BaseEntity {
  category: string;
  name: string;
  defaultDescription: string;
  defaultScopeBullet: string;
  pricingSuggestionType: PricingSuggestionType;
  defaultPricingHintsJson: string;
  active: boolean;
}

export interface PricingTemplate extends BaseEntity {
  buildingType: string;
  serviceType: string;
  condition: WalkthroughCondition | "";
  frequency: WalkthroughFrequency | "";
  squareFootageRangeMin: number | null;
  squareFootageRangeMax: number | null;
  estimatedHours: number | null;
  targetMargin: number | null;
  recommendedRangeMin: number | null;
  recommendedRangeMax: number | null;
  notes: string;
  active: boolean;
}

export interface Proposal extends BaseEntity {
  proposalNumber: string;
  clientId: string;
  locationId: string;
  walkthroughId: string;
  currentVersionId: string;
  status: ProposalStatus;
  lostReasonNote: string;
}

export interface ProposalPreparedBySnapshot {
  name: string;
  email: string;
  role: UserRole | "";
}

export interface ProposalBrandSnapshot {
  companyName: string;
  logoRef: string;
  footerText: string;
  senderEmail: string;
  brandColors: {
    primary: string;
    secondary: string;
  };
  proposalDefaults: {
    coverHeadline: string;
    introNote: string;
    guarantees: string[];
  };
}

export interface ProposalClientSnapshot {
  id: string;
  companyName: string;
  currentCleaningProvider: string;
  referredBy: string;
}

export interface ProposalContactSnapshot {
  id: string;
  name: string;
  title: string;
  phone: string;
  email: string;
  isPrimary: boolean;
}

export interface ProposalLocationSnapshot {
  id: string;
  serviceAddress: string;
  billingAddress: string;
  buildingType: string;
  squareFootage: number | null;
}

export interface ProposalWalkthroughSnapshot {
  id: string;
  status: WalkthroughStatus;
  conditionOverall: WalkthroughCondition | "";
  buildingType: string;
  squareFootage: number | null;
  frequencyType: WalkthroughFrequency | "";
  frequencyCustom: string;
  generalNotes: string;
  clientFacingNotes: string;
}

export interface ProposalVersionSourceSnapshot {
  capturedAt: string;
  proposalId: string;
  proposalNumber: string;
  client: ProposalClientSnapshot | null;
  contacts: ProposalContactSnapshot[];
  location: ProposalLocationSnapshot | null;
  walkthrough: ProposalWalkthroughSnapshot | null;
  brand: ProposalBrandSnapshot;
  preparedBy: ProposalPreparedBySnapshot;
}

export interface ProposalPreviewSnapshot {
  generatedAt: string;
  proposalLengthType: ProposalLengthType | "";
  versionUpdatedAt: string;
  payloadHash: string;
}

export interface ProposalVersion extends BaseEntity {
  proposalId: string;
  versionNumber: number;
  templateType: ProposalTemplateType | "";
  proposalLengthType: ProposalLengthType | "";
  serviceType: string;
  frequency: WalkthroughFrequency | "";
  frequencyCustom: string;
  startDate: string;
  expirationDate: string;
  basePrice: number | null;
  oneTimePrice: number | null;
  startupFee: number | null;
  consumablesCharge: number | null;
  addOnsTotal: number | null;
  discountType: DiscountType;
  discountValue: number | null;
  discountReason: string;
  taxEnabled: boolean;
  taxRate: number | null;
  monthlyTotal: number | null;
  oneTimeTotal: number | null;
  internalBreakdownJson: string;
  scopeSummary: string;
  scopeStructuredJson: string;
  clientNotes: string;
  internalNotes: string;
  termsTemplateId: string;
  termsTitleSnapshot: string;
  termsBodySnapshot: string;
  draftSnapshotJson: string;
  versionSnapshotJson: string;
  previewSnapshotJson: string;
  pdfBlobRef: string;
  pdfGeneratedAt: string;
  signedPdfBlobRef: string;
  signedPdfGeneratedAt: string;
  signerNameSnapshot: string;
  signerEmailSnapshot: string;
  isLocked: boolean;
  sentAt: string;
  signedAt: string;
}

export interface ProposalAddOn extends BaseEntity {
  proposalVersionId: string;
  type: string;
  label: string;
  description: string;
  amount: number | null;
  quantity: number | null;
  unit: string;
  includedInClientView: boolean;
}

export interface TermsTemplate extends BaseEntity {
  type: TermsTemplateType;
  title: string;
  body: string;
  active: boolean;
}

export interface Reminder extends BaseEntity {
  proposalId: string;
  dueDate: string;
  note: string;
  completed: boolean;
}

export interface AppSettings extends BaseEntity {
  companyName: string;
  logoRef: string;
  brandColorsJson: string;
  footerText: string;
  senderEmail: string;
  proposalDefaultsJson: string;
  signatureSettingsJson: string;
  deliverySettingsJson: string;
}

export interface StoredFileBlob extends BaseEntity {
  kind: StoredFileKind;
  proposalId: string;
  proposalVersionId: string;
  filename: string;
  mimeType: string;
  byteSize: number;
  blob: Blob;
}

export interface Signature extends BaseEntity {
  proposalId: string;
  proposalVersionId: string;
  proposalDeliveryId: string;
  signerName: string;
  signerEmail: string;
  signerTitle: string;
  signatureImageRef: string;
  deliveryTokenSnapshot: string;
  source: SignatureSource;
  signedAt: string;
  method: SignatureMethod;
}

export interface ProposalDelivery extends BaseEntity {
  proposalId: string;
  proposalVersionId: string;
  deliveryMode: ProposalDeliveryMode;
  recipientEmail: string;
  subjectSnapshot: string;
  bodySnapshot: string;
  secureToken: string;
  publicUrlSnapshot: string;
  tokenStatus: ProposalDeliveryTokenStatus;
  tokenExpiresAt: string;
  sentAt: string;
  openedAt: string;
  viewedAt: string;
  signingStartedAt: string;
  signedAt: string;
  status: ProposalDeliveryStatus;
  deliverySnapshotJson: string;
  signedArtifactRef: string;
  senderUserId: string;
  senderDisplayNameSnapshot: string;
  replyToEmailSnapshot: string;
  errorMessage: string;
}

export interface OnboardingDetails extends BaseEntity {
  proposalId: string;
  proposalVersionId: string;
  preferredStartDate: string;
  alarmEntryNotes: string;
  specialInstructions: string;
}

export interface Workspace extends BaseEntity {
  name: string;
  ownerAuthUserId: string;
}

export interface UserProfile extends BaseEntity {
  authUserId: string;
  email: string;
  fullName: string;
  role: UserRole;
}

export interface SyncQueueItem extends BaseEntity {
  entityType: SyncEntityType;
  entityId: string;
  operation: SyncOperation;
  status: SyncQueueStatus;
  payloadJson: string;
  attemptCount: number;
  lastAttemptAt: string;
  nextRetryAt: string;
  lastError: string;
}

export interface RecordSyncState extends BaseEntity {
  entityType: SyncEntityType;
  entityId: string;
  status: SyncStatus;
  pendingOperation: SyncOperation | "";
  lastError: string;
  remoteUpdatedAt: string;
  conflictDetectedAt: string;
  remoteSnapshotJson: string;
}

export interface SyncMetadataRecord extends BaseEntity {
  key: string;
  valueJson: string;
}

export interface SignatureSettings {
  approvalStatement: string;
  requireSignerEmail: boolean;
  signatureDateFormat: "long" | "compact";
  remoteSigningEnabled: boolean;
  allowRemoteSigningAfterExpiration: boolean;
  postSignTokenBehavior: "remain_viewable" | "revoke";
}

export interface DeliverySettings {
  defaultDeliveryMode: ProposalDeliveryMode;
  linkExpirationEnabled: boolean;
  linkExpirationDays: number;
  senderDisplayName: string;
  replyToEmail: string;
  autoFollowupEnabled: boolean;
  sentFollowupDays: number;
  viewedFollowupDays: number;
  expirationWarningDays: number;
}

export interface AuditLog {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  detailsJson: string;
  createdAt: string;
  updatedAt?: string;
  workspaceId?: string;
}

export interface AppSession {
  userId: string;
  createdAt: string;
  authMode?: AuthMode;
}

export interface SessionUser {
  id: string;
  authUserId: string;
  profileId: string;
  workspaceId: string;
  email: string;
  name: string;
  role: UserRole;
  authMode: AuthMode;
}

export interface WalkthroughPricingAddOn {
  id: string;
  type: string;
  label: string;
  description: string;
  amount: number | null;
  quantity: number | null;
  unit: string;
  includeInClientView: boolean;
}

export interface WalkthroughPricingDraft {
  recurringMonthlyPrice: number | null;
  oneTimeDeepCleanPrice: number | null;
  startupFee: number | null;
  consumablesCharge: number | null;
  addOns: WalkthroughPricingAddOn[];
  discountType: DiscountType;
  discountValue: number | null;
  discountReason: string;
  taxEnabled: boolean;
  taxRate: number | null;
}

export interface PricingAssistantSnapshot {
  matchedTemplateIds: string[];
  matchedTemplateSummaries: string[];
  specialtyConditions: string[];
  estimatedLaborHours: number | null;
  targetMargin: number | null;
  recommendedRangeMin: number | null;
  recommendedRangeMax: number | null;
  suggestionNotes: string[];
}

export interface ProposalScopeSection {
  id: string;
  title: string;
  bullets: string[];
}

export interface ProposalDraftSnapshot {
  selectedServiceLibraryIds: string[];
  scopeGenerationNotes: string[];
  sourceWalkthroughStatus: WalkthroughStatus | "";
  generatedAt: string;
}

export interface ProposalPricingSummary {
  recurringBase: number;
  oneTimeBase: number;
  startupFee: number;
  consumablesCharge: number;
  monthlyAddOnTotal: number;
  oneTimeAddOnTotal: number;
  addOnsTotal: number;
  clientVisibleAddOnTotal: number;
  monthlySubtotal: number;
  oneTimeSubtotal: number;
  subtotal: number;
  discountAmount: number;
  discountAllocatedToMonthly: number;
  discountAllocatedToOneTime: number;
  taxAmount: number;
  taxAllocatedToMonthly: number;
  taxAllocatedToOneTime: number;
  monthlyTotal: number;
  oneTimeTotal: number;
  grandTotal: number;
  totalSnapshot: string;
}

export interface AuditLogDetails {
  summary?: string;
  description?: string;
  clientId?: string;
  locationId?: string;
  walkthroughId?: string;
  proposalId?: string;
  versionId?: string;
  reminderId?: string;
  companyName?: string;
  proposalNumber?: string;
  versionNumber?: number;
  status?: WalkthroughStatus | ProposalStatus;
  priceSnapshot?: string;
  relatedCount?: number;
  [key: string]: unknown;
}

export interface DashboardData {
  totalClients: number;
  totalContacts: number;
  totalLocations: number;
  totalWalkthroughs: number;
  totalProposals: number;
  pendingReminders: number;
  expiringProposals: number;
  recentActivity: AuditLog[];
}

export interface ClientDetailData {
  client: Client;
  contacts: Contact[];
  locations: Location[];
  walkthroughs: Walkthrough[];
  proposals: Proposal[];
  recentActivity: AuditLog[];
}

export interface WalkthroughDetailData {
  walkthrough: Walkthrough;
  client: Client | null;
  contacts: Contact[];
  location: Location | null;
  areas: WalkthroughArea[];
}

export interface ProposalListItem {
  proposal: Proposal;
  client: Client | null;
  location: Location | null;
  currentVersion: ProposalVersion | null;
  reminderCount: number;
  totalSnapshot: string;
  isExpired: boolean;
  isExpiringSoon: boolean;
}

export interface ProposalDetailData {
  proposal: Proposal;
  client: Client | null;
  contacts: Contact[];
  location: Location | null;
  walkthrough: Walkthrough | null;
  walkthroughAreas: WalkthroughArea[];
  versions: ProposalVersion[];
  addOnsByVersionId: Record<string, ProposalAddOn[]>;
  reminders: Reminder[];
  termsTemplates: TermsTemplate[];
  serviceLibrary: ServiceLibraryItem[];
  deliveriesByVersionId: Record<string, ProposalDelivery[]>;
  signaturesByVersionId: Record<string, Signature[]>;
  onboardingByVersionId: Record<string, OnboardingDetails[]>;
  recentActivity: AuditLog[];
}

export interface ProposalStatusChecklistItem {
  id: string;
  label: string;
  satisfied: boolean;
}

export interface ProposalStatusValidation {
  canTransition: boolean;
  checklist: ProposalStatusChecklistItem[];
}
