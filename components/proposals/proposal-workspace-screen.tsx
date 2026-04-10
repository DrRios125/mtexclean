"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLiveQuery } from "dexie-react-hooks";
import {
  BellRing,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  FileCheck2,
  FileText,
  Lock,
  LoaderCircle,
  Mail,
  PenLine,
  Plus,
  Save,
  Share2,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { toast } from "sonner";

import { ProposalOnboardingDialog } from "@/components/proposals/proposal-onboarding-dialog";
import { ProposalDeliveryHistory } from "@/components/proposals/proposal-delivery-history";
import { ProposalDeliveryReadinessPanel } from "@/components/proposals/proposal-delivery-readiness-panel";
import { ProposalPdfActionBar } from "@/components/proposals/proposal-pdf-action-bar";
import { ProposalPdfPreviewPanel } from "@/components/proposals/proposal-pdf-preview-panel";
import { ProposalPdfReadinessPanel } from "@/components/proposals/proposal-pdf-readiness-panel";
import { ProposalSendDialog } from "@/components/proposals/proposal-send-dialog";
import { ProposalSignatureReadinessPanel } from "@/components/proposals/proposal-signature-readiness-panel";
import { ProposalSigningDialog } from "@/components/proposals/proposal-signing-dialog";
import { ProposalScopeSectionEditor } from "@/components/proposals/proposal-scope-section-editor";
import { ActivityFeed } from "@/components/shared/activity-feed";
import { CollapsiblePanel } from "@/components/shared/collapsible-panel";
import { DeleteConfirmation } from "@/components/shared/delete-confirmation";
import { EmptyState } from "@/components/shared/empty-state";
import { FieldError, FormSection, StickyFormActions } from "@/components/shared/form-parts";
import { ListSkeleton } from "@/components/shared/list-skeleton";
import { PageIntro } from "@/components/shared/page-intro";
import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/use-auth";
import { useUnsavedChangesWarning } from "@/hooks/use-unsaved-changes-warning";
import { proposalFollowupService } from "@/lib/automation/proposalFollowupService";
import { pdfExportService } from "@/lib/pdf/pdfExportService";
import { proposalPdfService } from "@/lib/services/proposal-pdf-service";
import { proposalDeliveryService } from "@/lib/services/proposal-delivery-service";
import { proposalDeliveryReadinessService } from "@/lib/services/proposalDeliveryReadinessService";
import { proposalPricingService } from "@/lib/services/proposal-pricing-service";
import { onboardingDetailsService } from "@/lib/services/onboarding-details-service";
import { proposalPdfReadinessService } from "@/lib/services/proposalPdfReadinessService";
import { proposalSigningService } from "@/lib/services/proposal-signing-service";
import { proposalSignatureReadinessService } from "@/lib/services/proposalSignatureReadinessService";
import { proposalService } from "@/lib/services/proposal-service";
import { proposalStatusService } from "@/lib/services/proposal-status-service";
import { proposalVersionService } from "@/lib/services/proposal-version-service";
import { reminderService } from "@/lib/services/reminder-service";
import { scopeGenerationService } from "@/lib/services/scope-generation-service";
import { settingsService } from "@/lib/services/settings-service";
import { termsTemplateService } from "@/lib/services/terms-template-service";
import type {
  OnboardingDetails,
  ProposalAddOn,
  ProposalDelivery,
  ProposalScopeSection,
  ProposalStatus,
  ProposalVersion,
  Signature,
  TermsTemplateType,
} from "@/lib/types/entities";
import { cn } from "@/lib/utils";
import { formatDate, formatDateTime } from "@/lib/utils/dates";
import { compactAddress, formatCurrency } from "@/lib/utils/formatters";
import { createId } from "@/lib/utils/id";
import {
  parseProposalDraftSnapshot,
  parseProposalPreviewSnapshot,
  parseProposalScopeSections,
  parseProposalVersionSourceSnapshot,
} from "@/lib/utils/proposal-storage";
import {
  createProposalScopeSection,
  proposalLengthTypes,
  proposalStatuses,
  proposalTemplateTypes,
  termsTemplateTypes,
} from "@/lib/utils/proposals";
import { defaultAddOnCatalog, walkthroughFrequencyOptions } from "@/lib/utils/walkthroughs";
import { parseWalkthroughAssistantSnapshot } from "@/lib/utils/walkthrough-storage";
import {
  type ProposalOnboardingFormValues,
  type ProposalSigningFormValues,
} from "@/lib/validators/proposal-signing-validator";
import {
  type ProposalDeliveryFormValues,
} from "@/lib/validators/proposal-delivery-validator";
import {
  parseProposalNumericInput,
  proposalFormSchema,
  reminderFormSchema,
  termsTemplateFormSchema,
  type ProposalAddOnFormValues,
  type ProposalFormValues,
  type ProposalScopeSectionFormValues,
  type ReminderFormValues,
  type TermsTemplateFormValues,
} from "@/lib/validators/proposal-validators";

type ProposalWorkspaceTab =
  | "overview"
  | "scope"
  | "pricing"
  | "terms"
  | "review"
  | "preview"
  | "reminders";

const workspaceTabs: Array<{ id: ProposalWorkspaceTab; label: string }> = [
  { id: "overview", label: "Overview" },
  { id: "scope", label: "Scope" },
  { id: "pricing", label: "Pricing" },
  { id: "terms", label: "Terms" },
  { id: "review", label: "Review" },
  { id: "preview", label: "Preview" },
  { id: "reminders", label: "Reminders" },
];

type ProposalArtifactAction =
  | "preview"
  | "pdf"
  | "download"
  | "share"
  | "view"
  | "sign"
  | "signed-view"
  | "signed-download"
  | "signed-share"
  | null;

type ProposalPreviewSource = "preview" | "generated-pdf" | "signed-pdf" | null;

function toNumericDisplay(value: number | null) {
  return value === null ? "" : String(value);
}

function createEmptyScopeSectionForm(): ProposalScopeSectionFormValues {
  return {
    id: createId("scope-section"),
    title: "",
    bullets: [{ id: createId("scope-bullet"), text: "" }],
  };
}

function createEmptyProposalAddOnForm(type = "Other"): ProposalAddOnFormValues {
  return {
    id: createId("proposal-addon"),
    type,
    label: type,
    description: "",
    amount: "",
    quantity: "1",
    unit: "job",
    includedInClientView: true,
  };
}

function createEmptyProposalFormValues(): ProposalFormValues {
  return {
    proposalId: "",
    versionId: "",
    templateType: "",
    proposalLengthType: "",
    serviceType: "",
    frequency: "",
    frequencyCustom: "",
    startDate: "",
    expirationDate: "",
    basePrice: "",
    oneTimePrice: "",
    startupFee: "",
    consumablesCharge: "",
    discountType: "fixed",
    discountValue: "",
    discountReason: "",
    taxEnabled: false,
    taxRate: "",
    scopeSummary: "",
    scopeSections: [createEmptyScopeSectionForm()],
    clientNotes: "",
    internalNotes: "",
    termsTemplateId: "",
    termsTitleSnapshot: "",
    termsBodySnapshot: "",
    selectedServiceLibraryIds: [],
    addOns: [],
    status: "Draft",
    lostReasonNote: "",
  };
}

function createEmptyOnboardingValues(): ProposalOnboardingFormValues {
  return {
    preferredStartDate: "",
    alarmEntryNotes: "",
    specialInstructions: "",
  };
}

function toScopeSectionFormValues(
  section: ProposalScopeSection,
  index: number,
): ProposalScopeSectionFormValues {
  return {
    id: section.id || createId(`scope-section-${index + 1}`),
    title: section.title,
    bullets:
      section.bullets.length > 0
        ? section.bullets.map((bullet) => ({
            id: createId("scope-bullet"),
            text: bullet,
          }))
        : [{ id: createId("scope-bullet"), text: "" }],
  };
}

function toProposalFormValues(
  proposalId: string,
  version: ProposalVersion,
  addOns: ProposalAddOn[],
): ProposalFormValues {
  const draftSnapshot = parseProposalDraftSnapshot(version);
  const scopeSections = parseProposalScopeSections(version);

  return {
    proposalId,
    versionId: version.id,
    templateType: version.templateType,
    proposalLengthType: version.proposalLengthType,
    serviceType: version.serviceType,
    frequency: version.frequency,
    frequencyCustom: version.frequencyCustom,
    startDate: version.startDate,
    expirationDate: version.expirationDate,
    basePrice: toNumericDisplay(version.basePrice),
    oneTimePrice: toNumericDisplay(version.oneTimePrice),
    startupFee: toNumericDisplay(version.startupFee),
    consumablesCharge: toNumericDisplay(version.consumablesCharge),
    discountType: version.discountType,
    discountValue: toNumericDisplay(version.discountValue),
    discountReason: version.discountReason,
    taxEnabled: version.taxEnabled,
    taxRate: toNumericDisplay(version.taxRate),
    scopeSummary: version.scopeSummary,
    scopeSections:
      scopeSections.length > 0
        ? scopeSections.map((section, index) => toScopeSectionFormValues(section, index))
        : [createEmptyScopeSectionForm()],
    clientNotes: version.clientNotes,
    internalNotes: version.internalNotes,
    termsTemplateId: version.termsTemplateId,
    termsTitleSnapshot: version.termsTitleSnapshot,
    termsBodySnapshot: version.termsBodySnapshot,
    selectedServiceLibraryIds: draftSnapshot.selectedServiceLibraryIds,
    addOns: addOns.map((addOn) => ({
      id: addOn.id,
      type: addOn.type,
      label: addOn.label,
      description: addOn.description,
      amount: toNumericDisplay(addOn.amount),
      quantity: toNumericDisplay(addOn.quantity),
      unit: addOn.unit,
      includedInClientView: addOn.includedInClientView,
    })),
    status: "Draft",
    lostReasonNote: "",
  };
}

function buildMutationInput(values: ProposalFormValues) {
  return {
    templateType: values.templateType,
    proposalLengthType: values.proposalLengthType,
    serviceType: values.serviceType,
    frequency: values.frequency,
    frequencyCustom: values.frequencyCustom,
    startDate: values.startDate,
    expirationDate: values.expirationDate,
    basePrice: parseProposalNumericInput(values.basePrice),
    oneTimePrice: parseProposalNumericInput(values.oneTimePrice),
    startupFee: parseProposalNumericInput(values.startupFee),
    consumablesCharge: parseProposalNumericInput(values.consumablesCharge),
    discountType: values.discountType,
    discountValue: parseProposalNumericInput(values.discountValue),
    discountReason: values.discountReason,
    taxEnabled: values.taxEnabled,
    taxRate: parseProposalNumericInput(values.taxRate),
    scopeSummary: values.scopeSummary,
    scopeSections: values.scopeSections.map((section) => ({
      id: section.id,
      title: section.title,
      bullets: section.bullets.map((bullet) => bullet.text).filter(Boolean),
    })),
    clientNotes: values.clientNotes,
    internalNotes: values.internalNotes,
    termsTemplateId: values.termsTemplateId,
    termsTitleSnapshot: values.termsTitleSnapshot,
    termsBodySnapshot: values.termsBodySnapshot,
    selectedServiceLibraryIds: values.selectedServiceLibraryIds,
    addOns: values.addOns.map((addOn) => ({
      id: addOn.id,
      type: addOn.type,
      label: addOn.label,
      description: addOn.description,
      amount: parseProposalNumericInput(addOn.amount),
      quantity: parseProposalNumericInput(addOn.quantity),
      unit: addOn.unit,
      includedInClientView: addOn.includedInClientView,
    })),
  };
}

function createDraftChecklist(values: ProposalFormValues, proposalInfo: { clientId: string; locationId: string }) {
  const hasPricing =
    parseProposalNumericInput(values.basePrice) !== null ||
    parseProposalNumericInput(values.oneTimePrice) !== null ||
    parseProposalNumericInput(values.startupFee) !== null ||
    parseProposalNumericInput(values.consumablesCharge) !== null ||
    values.addOns.some((addOn) => parseProposalNumericInput(addOn.amount) !== null);
  const hasScope =
    values.scopeSummary.trim().length > 0 ||
    values.scopeSections.some((section) => {
      return (
        section.title.trim().length > 0 ||
        section.bullets.some((bullet) => bullet.text.trim().length > 0)
      );
    });

  const checklist = [
    { id: "client", label: "Linked client exists", satisfied: Boolean(proposalInfo.clientId) },
    { id: "location", label: "Linked location exists", satisfied: Boolean(proposalInfo.locationId) },
    { id: "template", label: "Proposal type selected", satisfied: values.templateType.length > 0 },
    { id: "length", label: "Proposal length selected", satisfied: values.proposalLengthType.length > 0 },
    { id: "pricing", label: "Pricing structure exists", satisfied: hasPricing },
    {
      id: "terms",
      label: "Terms snapshot exists",
      satisfied: values.termsTitleSnapshot.trim().length > 0 && values.termsBodySnapshot.trim().length > 0,
    },
    { id: "scope", label: "Scope content exists", satisfied: hasScope },
  ];

  return {
    isValid: checklist.every((item) => item.satisfied),
    checklist,
  };
}

function getExpirationState(expirationDate: string) {
  if (!expirationDate) {
    return {
      isExpired: false,
      isSoon: false,
      label: "Expiration not set",
    };
  }

  const today = new Date();
  const target = new Date(`${expirationDate}T00:00:00`);
  const daysUntil = Math.ceil((target.getTime() - today.getTime()) / 86_400_000);

  if (daysUntil < 0) {
    return {
      isExpired: true,
      isSoon: false,
      label: "Proposal expiration has passed",
    };
  }

  if (daysUntil <= 7) {
    return {
      isExpired: false,
      isSoon: true,
      label: `Expires in ${daysUntil} day${daysUntil === 1 ? "" : "s"}`,
    };
  }

  return {
    isExpired: false,
    isSoon: false,
    label: `Expires ${formatDate(expirationDate)}`,
  };
}

function VersionCard({
  version,
  active,
  isCurrent,
  onSelect,
}: {
  version: ProposalVersion;
  active: boolean;
  isCurrent: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      className={cn(
        "w-full rounded-[1.25rem] border px-4 py-4 text-left transition-all",
        active ? "border-primary bg-primary/6 shadow-lg shadow-primary/10" : "border-border/70 bg-background/75 hover:bg-white",
      )}
      onClick={onSelect}
    >
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={active ? "default" : "secondary"}>V{version.versionNumber}</Badge>
        {isCurrent ? <Badge variant="outline">Current</Badge> : null}
        {version.signedAt ? <Badge variant="secondary">Signed</Badge> : null}
        {version.isLocked ? <Badge variant="outline">Locked</Badge> : <Badge variant="outline">Editable</Badge>}
      </div>
      <p className="mt-3 text-sm text-foreground">{version.templateType || "Type not set"}</p>
      <p className="mt-1 text-xs uppercase tracking-[0.18em] text-muted-foreground">
        Updated {formatDateTime(version.updatedAt)}
      </p>
    </button>
  );
}

function TabButton({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      size="sm"
      variant={active ? "default" : "outline"}
      onClick={onClick}
    >
      {label}
    </Button>
  );
}

function ProposalSigningStatusCard({
  canSign,
  isSignedVersion,
  hasSignedPdf,
  activeAction,
  latestSignature,
  signedSourceLabel,
  latestOnboardingDetails,
  onOpenSigning,
  onDuplicateSignedVersion,
  onViewSignedPdf,
  onDownloadSignedPdf,
  onShareSignedPdf,
}: {
  canSign: boolean;
  isSignedVersion: boolean;
  hasSignedPdf: boolean;
  activeAction: ProposalArtifactAction;
  latestSignature: Signature | null;
  signedSourceLabel: string;
  latestOnboardingDetails: OnboardingDetails | null;
  onOpenSigning: () => void;
  onDuplicateSignedVersion: () => void;
  onViewSignedPdf: () => void;
  onDownloadSignedPdf: () => void;
  onShareSignedPdf: () => void;
}) {
  const busy = activeAction !== null;

  return (
    <Card className="border-white/80 bg-white">
      <CardHeader className="border-b border-border/60">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle>Approval & Signed Artifact</CardTitle>
          {latestSignature ? <Badge variant="secondary">Signed</Badge> : <Badge variant="outline">Awaiting Signature</Badge>}
        </div>
      </CardHeader>
      <CardContent className="space-y-4 px-5 py-5">
        {latestSignature ? (
          <div className="rounded-[1.25rem] border border-emerald-200 bg-emerald-50 p-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 size-4 text-emerald-700" />
              <div className="text-sm text-emerald-950">
                <p className="font-medium">
                  Signed by {latestSignature.signerName}
                  {latestSignature.signerTitle ? `, ${latestSignature.signerTitle}` : ""}
                </p>
                <p className="mt-1 leading-6">
                  Approved {formatDateTime(latestSignature.signedAt)}
                  {latestSignature.signerEmail ? ` • ${latestSignature.signerEmail}` : ""}
                  {signedSourceLabel ? ` • ${signedSourceLabel}` : ""}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-[1.25rem] border border-border/70 bg-background/75 p-4 text-sm leading-6 text-muted-foreground">
            Capture the client signature on the tablet to approve the proposal, lock this version, and generate the signed PDF artifact.
          </div>
        )}

        {latestOnboardingDetails ? (
          <div className="rounded-[1.25rem] border border-border/70 bg-background/75 p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Onboarding</p>
            <div className="mt-3 space-y-2 text-sm text-muted-foreground">
              <p>
                Preferred start:{" "}
                <span className="text-foreground">
                  {latestOnboardingDetails.preferredStartDate
                    ? formatDate(latestOnboardingDetails.preferredStartDate)
                    : "Not captured"}
                </span>
              </p>
              {latestOnboardingDetails.alarmEntryNotes ? (
                <p>Alarm / entry: {latestOnboardingDetails.alarmEntryNotes}</p>
              ) : null}
              {latestOnboardingDetails.specialInstructions ? (
                <p>Special instructions: {latestOnboardingDetails.specialInstructions}</p>
              ) : null}
            </div>
          </div>
        ) : null}

        <div className="flex flex-wrap gap-3">
          {!isSignedVersion ? (
            <Button type="button" size="lg" onClick={onOpenSigning} disabled={!canSign || busy}>
              {activeAction === "sign" ? <LoaderCircle className="size-4 animate-spin" /> : <PenLine className="size-4" />}
              {activeAction === "sign" ? "Saving Signature" : "Sign On iPad"}
            </Button>
          ) : (
            <Button type="button" size="lg" variant="outline" onClick={onDuplicateSignedVersion} disabled={busy}>
              <Copy className="size-4" />
              Duplicate Signed Version to New Draft
            </Button>
          )}

          <Button type="button" size="lg" variant="outline" onClick={onViewSignedPdf} disabled={!hasSignedPdf || busy}>
            {activeAction === "signed-view" ? <LoaderCircle className="size-4 animate-spin" /> : <Eye className="size-4" />}
            {activeAction === "signed-view" ? "Opening Signed PDF" : "View Signed PDF"}
          </Button>
          <Button type="button" size="lg" variant="outline" onClick={onDownloadSignedPdf} disabled={!hasSignedPdf || busy}>
            {activeAction === "signed-download" ? <LoaderCircle className="size-4 animate-spin" /> : <Download className="size-4" />}
            {activeAction === "signed-download" ? "Preparing Download" : "Download Signed PDF"}
          </Button>
          <Button type="button" size="lg" variant="outline" onClick={onShareSignedPdf} disabled={!hasSignedPdf || busy}>
            {activeAction === "signed-share" ? <LoaderCircle className="size-4 animate-spin" /> : <Share2 className="size-4" />}
            {activeAction === "signed-share" ? "Preparing Share" : "Share Signed PDF"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export function ProposalWorkspaceScreen({ proposalId }: { proposalId: string }) {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<ProposalWorkspaceTab>("overview");
  const [selectedVersionId, setSelectedVersionId] = useState("");
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [pendingStatus, setPendingStatus] = useState<ProposalStatus>("Draft");
  const [lostReasonNote, setLostReasonNote] = useState("");
  const [termsDialogOpen, setTermsDialogOpen] = useState(false);
  const [editingTermsTemplateId, setEditingTermsTemplateId] = useState<string | null>(null);
  const [reminderDialogOpen, setReminderDialogOpen] = useState(false);
  const [editingReminderId, setEditingReminderId] = useState<string | null>(null);
  const [signingDialogOpen, setSigningDialogOpen] = useState(false);
  const [sendDialogOpen, setSendDialogOpen] = useState(false);
  const [deliverySubmitting, setDeliverySubmitting] = useState(false);
  const [deliveryPrefill, setDeliveryPrefill] = useState<Partial<ProposalDeliveryFormValues> | null>(null);
  const [onboardingDialogOpen, setOnboardingDialogOpen] = useState(false);
  const [onboardingSubmitting, setOnboardingSubmitting] = useState(false);
  const [followupRunning, setFollowupRunning] = useState(false);
  const [onboardingDefaults, setOnboardingDefaults] = useState<ProposalOnboardingFormValues>(
    createEmptyOnboardingValues(),
  );
  const [pdfAction, setPdfAction] = useState<ProposalArtifactAction>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [previewGeneratedAt, setPreviewGeneratedAt] = useState("");
  const [previewSource, setPreviewSource] = useState<ProposalPreviewSource>(null);
  const detail = useLiveQuery(() => proposalService.getProposalDetail(proposalId), [proposalId]);
  const signatureSettings = useLiveQuery(() => settingsService.getSignatureSettings(), []);
  const deliverySettings = useLiveQuery(() => settingsService.getDeliverySettings(), []);
  const form = useForm<ProposalFormValues>({
    resolver: zodResolver(proposalFormSchema),
    defaultValues: createEmptyProposalFormValues(),
  });
  const termsForm = useForm<TermsTemplateFormValues>({
    resolver: zodResolver(termsTemplateFormSchema),
    defaultValues: { type: "recurring", title: "", body: "", active: true },
  });
  const reminderForm = useForm<ReminderFormValues>({
    resolver: zodResolver(reminderFormSchema),
    defaultValues: { dueDate: "", note: "", completed: false },
  });
  const scopeSectionsFieldArray = useFieldArray({ control: form.control, name: "scopeSections" });
  const addOnsFieldArray = useFieldArray({ control: form.control, name: "addOns" });
  const formValues = useWatch({
    control: form.control,
    defaultValue: createEmptyProposalFormValues(),
  }) as ProposalFormValues;

  useUnsavedChangesWarning(form.formState.isDirty);

  const activeVersion = useMemo(() => {
    if (!detail) {
      return null;
    }

    const activeId = selectedVersionId || detail.proposal.currentVersionId;
    return detail.versions.find((version) => version.id === activeId) ?? detail.versions[0] ?? null;
  }, [detail, selectedVersionId]);

  const activeAddOns = useMemo(() => {
    if (!detail || !activeVersion) {
      return [];
    }

    return detail.addOnsByVersionId[activeVersion.id] ?? [];
  }, [activeVersion, detail]);
  const activeSignatures = useMemo(() => {
    if (!detail || !activeVersion) {
      return [];
    }

    return detail.signaturesByVersionId[activeVersion.id] ?? [];
  }, [activeVersion, detail]);
  const activeOnboardingDetails = useMemo(() => {
    if (!detail || !activeVersion) {
      return [];
    }

    return detail.onboardingByVersionId[activeVersion.id] ?? [];
  }, [activeVersion, detail]);
  const activeDeliveries = useMemo(() => {
    if (!detail || !activeVersion) {
      return [];
    }

    return (detail.deliveriesByVersionId[activeVersion.id] ?? [])
      .slice()
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  }, [activeVersion, detail]);
  const proposalRecordId = detail?.proposal.id ?? "";

  const resetSignature = useMemo(() => {
    if (!activeVersion) {
      return "";
    }

    return `${activeVersion.id}:${activeVersion.updatedAt}:${activeAddOns
      .map((addOn) => `${addOn.id}:${addOn.updatedAt}`)
      .join("|")}`;
  }, [activeAddOns, activeVersion]);
  const latestSignature = activeSignatures[0] ?? null;
  const latestOnboardingDetails = activeOnboardingDetails[0] ?? null;
  const allDeliveries = useMemo(() => {
    if (!detail) {
      return [];
    }

    return Object.values(detail.deliveriesByVersionId).flat();
  }, [detail]);
  const hasPriorProposalDeliveries = allDeliveries.length > 0;
  const hasPriorVersionDeliveries = activeDeliveries.length > 0;
  const sendActionLabel = hasPriorVersionDeliveries
    ? "Resend Same Version"
    : hasPriorProposalDeliveries || (activeVersion?.versionNumber ?? 0) > 1
      ? "Send Revised Version"
      : "Send Proposal";
  const latestSignedSourceLabel =
    latestSignature?.source === "remote" ? "Signed Remotely" : latestSignature ? "Signed On iPad" : "";
  const followupSummary = {
    viewedUnsigned:
      activeDeliveries.some((delivery) => Boolean(delivery.viewedAt)) &&
      !(activeVersion?.signedAt || activeVersion?.signedPdfBlobRef),
    latestSignedAt: activeDeliveries.find((delivery) => delivery.signedAt)?.signedAt || "",
  };

  useEffect(() => {
    if (!proposalRecordId || !activeVersion) {
      return;
    }

    form.reset(toProposalFormValues(proposalRecordId, activeVersion, activeAddOns));
  }, [activeAddOns, activeVersion, form, proposalRecordId, resetSignature]);

  useEffect(() => {
    setPreviewGeneratedAt("");
    setPreviewSource(null);
    setSigningDialogOpen(false);
    setSendDialogOpen(false);
    setDeliveryPrefill(null);
    setOnboardingDialogOpen(false);
    setOnboardingDefaults(createEmptyOnboardingValues());
    setPreviewUrl((current) => {
      if (current) {
        URL.revokeObjectURL(current);
      }

      return "";
    });
  }, [activeVersion?.id]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  if (detail === undefined) {
    return <ListSkeleton count={4} />;
  }

  if (!detail || !activeVersion) {
    return (
      <EmptyState
        icon={FileText}
        title="Proposal not found"
        description="This proposal is not available in local storage."
        actionHref="/proposals"
        actionLabel="Back to Proposals"
      />
    );
  }

  const walkthroughAssistant = detail.walkthrough
    ? parseWalkthroughAssistantSnapshot(detail.walkthrough)
    : null;
  const recommendedTermsType = proposalVersionService.inferTermsTypeFromVersion({
    templateType: formValues.templateType,
    frequency: formValues.frequency,
  });
  const recommendedTermsTemplates =
    detail.termsTemplates.filter((template) => template.active && template.type === recommendedTermsType);
  const currentTermsTemplate =
    detail.termsTemplates.find((template) => template.id === formValues.termsTemplateId) ?? null;
  const draftSnapshot = parseProposalDraftSnapshot(activeVersion);
  const sourceSnapshot = parseProposalVersionSourceSnapshot(activeVersion);
  const primaryContact =
    sourceSnapshot.contacts.find((contact) => contact.isPrimary) ??
    sourceSnapshot.contacts[0] ??
    null;
  const draftChecklist = createDraftChecklist(formValues, {
    clientId: detail.proposal.clientId,
    locationId: detail.proposal.locationId,
  });
  const pricingPreview = proposalPricingService.buildSummary({
    basePrice: parseProposalNumericInput(formValues.basePrice),
    oneTimePrice: parseProposalNumericInput(formValues.oneTimePrice),
    startupFee: parseProposalNumericInput(formValues.startupFee),
    consumablesCharge: parseProposalNumericInput(formValues.consumablesCharge),
    addOns: formValues.addOns.map((addOn) => ({
      id: addOn.id,
      proposalVersionId: activeVersion.id,
      type: addOn.type,
      label: addOn.label,
      description: addOn.description,
      amount: parseProposalNumericInput(addOn.amount),
      quantity: parseProposalNumericInput(addOn.quantity),
      unit: addOn.unit,
      includedInClientView: addOn.includedInClientView,
      createdAt: "",
      updatedAt: "",
    })),
    discountType: formValues.discountType,
    discountValue: parseProposalNumericInput(formValues.discountValue),
    taxEnabled: formValues.taxEnabled,
    taxRate: parseProposalNumericInput(formValues.taxRate),
  });
  const currentTotalForGuidance = pricingPreview.monthlyTotal + pricingPreview.oneTimeTotal;
  const isBelowRecommendedRange =
    walkthroughAssistant?.recommendedRangeMin != null &&
    currentTotalForGuidance > 0 &&
    currentTotalForGuidance < walkthroughAssistant.recommendedRangeMin;
  const statusValidation = proposalStatusService.validateStatusChange(
    detail.proposal,
    activeVersion,
    pendingStatus,
  );
  const reminderCounts = {
    total: detail.reminders.length,
    open: detail.reminders.filter((item) => !item.completed).length,
    overdue: detail.reminders.filter((item) => {
      return !item.completed && item.dueDate < new Date().toISOString().slice(0, 10);
    }).length,
  };
  const expirationState = getExpirationState(formValues.expirationDate);
  const tabIndex = workspaceTabs.findIndex((tab) => tab.id === activeTab);
  const currentVersionIsLatest = activeVersion.id === detail.proposal.currentVersionId;
  const isLocked = activeVersion.isLocked;
  const isSignedVersion = Boolean(activeVersion.signedAt || activeVersion.signedPdfBlobRef);
  const currentPreparedBy = user
    ? {
        name: user.name,
        email: user.email,
        role: user.role,
      }
    : null;
  const pdfReadiness = proposalPdfReadinessService.validate({
    proposal: detail.proposal,
    version: activeVersion,
    addOns: activeAddOns,
  });
  const signatureReadiness = proposalSignatureReadinessService.validate({
    proposal: detail.proposal,
    version: activeVersion,
    addOns: activeAddOns,
    isCurrentVersion: currentVersionIsLatest,
  });
  const preferredDeliveryContact =
    detail.contacts.find((contact) => contact.isPrimary && contact.email.trim()) ??
    detail.contacts.find((contact) => contact.email.trim()) ??
    null;
  const previewSnapshot = parseProposalPreviewSnapshot(activeVersion);
  const previewIsStale =
    Boolean(previewSnapshot.generatedAt) &&
    (previewSnapshot.versionUpdatedAt !== activeVersion.updatedAt ||
      previewSnapshot.proposalLengthType !== activeVersion.proposalLengthType);
  const generatedPdfIsStale =
    Boolean(activeVersion.pdfGeneratedAt) &&
      activeVersion.pdfGeneratedAt < activeVersion.updatedAt;
  const hasGeneratedPdf = Boolean(activeVersion.pdfBlobRef);
  const hasSignedPdf = Boolean(activeVersion.signedPdfBlobRef);
  const deliveryReadiness = proposalDeliveryReadinessService.validate({
    isAuthenticated: Boolean(user?.authMode === "cloud"),
    proposal: detail.proposal,
    version: activeVersion,
    recipientEmail:
      preferredDeliveryContact?.email ||
      primaryContact?.email ||
      "",
    deliveryMode:
      deliverySettings?.defaultDeliveryMode ?? "attachment_and_link",
    hasGeneratedPdf,
    hasUnsavedChanges: form.formState.isDirty,
    previewIsStale: previewIsStale || form.formState.isDirty,
    generatedPdfIsStale,
  });
  const activePreviewGeneratedAt =
    previewGeneratedAt ||
    previewSnapshot.generatedAt ||
    activeVersion.signedPdfGeneratedAt ||
    activeVersion.pdfGeneratedAt;
  const signerNameDefault = latestSignature?.signerName || primaryContact?.name || "";
  const signerEmailDefault = latestSignature?.signerEmail || primaryContact?.email || "";
  const approvalStatement =
    signatureSettings?.approvalStatement ||
    "By signing below, the client acknowledges review and approval of this proposal and authorizes M-Tex Cleaning to proceed based on the terms, scope, and pricing contained in this proposal.";
  const defaultDeliveryMode =
    deliverySettings?.defaultDeliveryMode ?? "attachment_and_link";

  const handleSaveDraft = form.handleSubmit(async (values) => {
    if (!draftChecklist.isValid) {
      toast.error("Complete the proposal draft requirements before saving.");
      return;
    }

    try {
      await proposalService.saveDraft(detail.proposal.id, activeVersion.id, {
        ...buildMutationInput(values),
        preparedBy: currentPreparedBy,
      });
      toast.success("Proposal draft saved.");
      form.reset(values);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save the proposal draft.");
    }
  });

  const handleDuplicateVersion = async () => {
    if (form.formState.isDirty) {
      toast.error("Save the current version before duplicating it.");
      return;
    }

    try {
      const version = await proposalService.duplicateCurrentVersion(detail.proposal.id, activeVersion.id);
      setSelectedVersionId(version.id);
      setActiveTab("overview");
      toast.success(`Created proposal version ${version.versionNumber}.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to duplicate the version.");
    }
  };

  const handleLockVersion = async () => {
    if (form.formState.isDirty) {
      toast.error("Save the current version before locking it.");
      return;
    }

    try {
      await proposalService.lockVersion(detail.proposal.id, activeVersion.id);
      toast.success("Version locked.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to lock the version.");
    }
  };

  const handleApplyTermsTemplate = (templateId: string) => {
    const template = detail.termsTemplates.find((item) => item.id === templateId);

    if (!template) {
      return;
    }

    form.setValue("termsTemplateId", template.id, { shouldDirty: true });
    form.setValue("termsTitleSnapshot", template.title, { shouldDirty: true });
    form.setValue("termsBodySnapshot", template.body, { shouldDirty: true });
    toast.success("Terms template applied to this proposal version.");
  };

  const openNewTermsTemplateDialog = () => {
    setEditingTermsTemplateId(null);
    termsForm.reset({
      type: recommendedTermsType,
      title: "",
      body: "",
      active: true,
    });
    setTermsDialogOpen(true);
  };

  const openEditTermsTemplateDialog = (templateId: string) => {
    const template = detail.termsTemplates.find((item) => item.id === templateId);

    if (!template) {
      return;
    }

    setEditingTermsTemplateId(template.id);
    termsForm.reset({
      type: template.type,
      title: template.title,
      body: template.body,
      active: template.active,
    });
    setTermsDialogOpen(true);
  };

  const handleSaveTermsTemplate = termsForm.handleSubmit(async (values) => {
    try {
      const template = editingTermsTemplateId
        ? await termsTemplateService.updateTemplate(editingTermsTemplateId, values)
        : await termsTemplateService.createTemplate(values);

      form.setValue("termsTemplateId", template.id, { shouldDirty: true });
      form.setValue("termsTitleSnapshot", template.title, { shouldDirty: true });
      form.setValue("termsBodySnapshot", template.body, { shouldDirty: true });
      setTermsDialogOpen(false);
      setEditingTermsTemplateId(null);
      toast.success(editingTermsTemplateId ? "Terms template updated." : "Terms template created.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save the terms template.");
    }
  });

  const openReminderEditor = (reminderId?: string) => {
    const reminder = reminderId ? detail.reminders.find((item) => item.id === reminderId) : null;
    setEditingReminderId(reminder?.id ?? null);
    reminderForm.reset(
      reminder
        ? {
            dueDate: reminder.dueDate,
            note: reminder.note,
            completed: reminder.completed,
          }
        : {
            dueDate: new Date().toISOString().slice(0, 10),
            note: "",
            completed: false,
          },
    );
    setReminderDialogOpen(true);
  };

  const handleSaveReminder = reminderForm.handleSubmit(async (values) => {
    try {
      if (editingReminderId) {
        await reminderService.updateReminder(editingReminderId, values);
      } else {
        await reminderService.createReminder({
          proposalId: detail.proposal.id,
          ...values,
        });
      }

      setReminderDialogOpen(false);
      setEditingReminderId(null);
      toast.success(editingReminderId ? "Reminder updated." : "Reminder created.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save the reminder.");
    }
  });

  const handleChangeStatus = async () => {
    try {
      await proposalStatusService.changeStatus(
        detail.proposal.id,
        pendingStatus,
        lostReasonNote,
      );
      setStatusDialogOpen(false);
      toast.success(`Proposal marked ${pendingStatus}.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to change proposal status.");
    }
  };

  const openSigningDialog = async () => {
    if (form.formState.isDirty) {
      toast.error("Save current changes before opening the signature flow.");
      return;
    }

    if (!signatureReadiness.isReady) {
      toast.error("Complete the signature readiness checklist before signing.");
      setActiveTab("review");
      return;
    }

    setOnboardingDefaults({
      preferredStartDate: latestOnboardingDetails?.preferredStartDate || activeVersion.startDate || "",
      alarmEntryNotes: latestOnboardingDetails?.alarmEntryNotes || "",
      specialInstructions: latestOnboardingDetails?.specialInstructions || "",
    });
    setSigningDialogOpen(true);

    try {
      await proposalSigningService.recordSignatureOpened(detail.proposal, activeVersion);
    } catch {
      // Audit logging failure should not block the signature flow.
    }
  };

  const openSendDialog = (prefill?: Partial<ProposalDeliveryFormValues> | null) => {
    if (form.formState.isDirty) {
      toast.error("Save current changes before sending the proposal.");
      return;
    }

    if (isSignedVersion) {
      toast.error("Signed proposal copy delivery is reserved for a later phase.");
      return;
    }

    setDeliveryPrefill(prefill ?? null);
    setSendDialogOpen(true);
  };

  const handleSendProposal = async (values: ProposalDeliveryFormValues) => {
    const nextReadiness = proposalDeliveryReadinessService.validate({
      isAuthenticated: Boolean(user?.authMode === "cloud"),
      proposal: detail.proposal,
      version: activeVersion,
      recipientEmail: values.recipientEmail,
      deliveryMode: values.deliveryMode,
      hasGeneratedPdf,
      hasUnsavedChanges: form.formState.isDirty,
      previewIsStale: previewIsStale || form.formState.isDirty,
      generatedPdfIsStale,
    });

    if (!nextReadiness.isReady) {
      toast.error("Resolve the delivery readiness items before sending.");
      return;
    }

    setDeliverySubmitting(true);

    try {
      await proposalDeliveryService.sendProposal({
        proposal: detail.proposal,
        version: activeVersion,
        recipientEmail: values.recipientEmail,
        deliveryMode: values.deliveryMode,
        subject: values.subject,
        body: values.body,
      });
      setSendDialogOpen(false);
      setDeliveryPrefill(null);
      toast.success("Proposal sent.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to send the proposal.");
    } finally {
      setDeliverySubmitting(false);
    }
  };

  const handleCopySecureLink = async (delivery: ProposalDelivery) => {
    if (!delivery.publicUrlSnapshot) {
      toast.error("No secure link is available for this delivery.");
      return;
    }

    try {
      await navigator.clipboard.writeText(delivery.publicUrlSnapshot);
      await proposalDeliveryService.recordSecureLinkCopied(delivery);
      toast.success("Secure proposal link copied.");
    } catch {
      toast.error("Unable to copy the secure link on this device.");
    }
  };

  const handleRevokeDelivery = async (delivery: ProposalDelivery) => {
    const confirmed = window.confirm(
      "Revoke this secure proposal link? The delivered public page will no longer open.",
    );

    if (!confirmed) {
      return;
    }

    try {
      await proposalDeliveryService.revokeDelivery(delivery);
      toast.success("Secure proposal link revoked.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to revoke the secure link.",
      );
    }
  };

  const handleResendDelivery = (delivery: ProposalDelivery) => {
    openSendDialog({
      recipientEmail: delivery.recipientEmail,
      deliveryMode: delivery.deliveryMode,
      subject: delivery.subjectSnapshot,
      body: delivery.bodySnapshot,
    });
  };

  const handleRunFollowupCheck = async () => {
    setFollowupRunning(true);

    try {
      const result = await proposalFollowupService.runAutomation({
        proposalId: detail.proposal.id,
      });

      if (result.createdCount > 0) {
        toast.success(`Created ${result.createdCount} follow-up reminder${result.createdCount === 1 ? "" : "s"}.`);
      } else {
        toast.success("No new follow-up reminders were needed.");
      }
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to run the follow-up automation check.",
      );
    } finally {
      setFollowupRunning(false);
    }
  };

  const replacePreviewUrl = (
    nextUrl: string,
    nextSource: ProposalPreviewSource,
    generatedAt: string,
  ) => {
    setPreviewUrl((current) => {
      if (current) {
        URL.revokeObjectURL(current);
      }

      return nextUrl;
    });
    setPreviewSource(nextSource);
    setPreviewGeneratedAt(generatedAt);
  };

  const handleGeneratePreview = async () => {
    if (form.formState.isDirty) {
      toast.error("Save current changes before generating a preview.");
      return;
    }

    if (!pdfReadiness.isReady) {
      toast.error("Complete the PDF readiness checklist before generating a preview.");
      setActiveTab("review");
      return;
    }

    setPdfAction("preview");

    try {
      const result = await proposalPdfService.generatePreview({
        proposal: detail.proposal,
        version: activeVersion,
        addOns: activeAddOns,
        preparedBy: currentPreparedBy,
      });
      replacePreviewUrl(
        pdfExportService.openBlob(result.blob),
        "preview",
        result.generatedAt,
      );
      setActiveTab("preview");
      toast.success("Final proposal preview generated.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to generate the final preview.",
      );
    } finally {
      setPdfAction(null);
    }
  };

  const handleGeneratePdf = async () => {
    if (form.formState.isDirty) {
      toast.error("Save current changes before generating a PDF.");
      return;
    }

    if (!pdfReadiness.isReady) {
      toast.error("Complete the PDF readiness checklist before generating a PDF.");
      setActiveTab("review");
      return;
    }

    setPdfAction("pdf");

    try {
      const result = await proposalPdfService.generatePdf({
        proposal: detail.proposal,
        version: activeVersion,
        addOns: activeAddOns,
        preparedBy: currentPreparedBy,
      });
      replacePreviewUrl(
        pdfExportService.openBlob(result.blob),
        "generated-pdf",
        result.generatedAt,
      );
      setActiveTab("preview");
      toast.success(
        hasGeneratedPdf
          ? "Final proposal PDF replaced."
          : "Final proposal PDF generated.",
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to generate the final proposal PDF.",
      );
    } finally {
      setPdfAction(null);
    }
  };

  const handleViewLastGeneratedPdf = async () => {
    if (!activeVersion.pdfBlobRef) {
      toast.error("No generated PDF is stored for this version yet.");
      return;
    }

    setPdfAction("view");

    try {
      const storedPdf = await proposalPdfService.getStoredPdf(activeVersion);

      if (!storedPdf) {
        toast.error("The stored PDF could not be found.");
        return;
      }

      replacePreviewUrl(
        pdfExportService.openBlob(storedPdf.blob),
        "generated-pdf",
        activeVersion.pdfGeneratedAt || storedPdf.updatedAt,
      );
      setActiveTab("preview");
      await proposalPdfService.recordView(detail.proposal, activeVersion);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to open the stored PDF.");
    } finally {
      setPdfAction(null);
    }
  };

  const handleDownloadPdf = async () => {
    if (!activeVersion.pdfBlobRef) {
      toast.error("Generate a PDF before downloading.");
      return;
    }

    setPdfAction("download");

    try {
      const storedPdf = await proposalPdfService.getStoredPdf(activeVersion);

      if (!storedPdf) {
        toast.error("The stored PDF could not be found.");
        return;
      }

      pdfExportService.downloadBlob(storedPdf.blob, storedPdf.filename);
      await proposalPdfService.recordDownload(detail.proposal, activeVersion);
      toast.success("PDF download started.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to download the PDF.");
    } finally {
      setPdfAction(null);
    }
  };

  const handleSharePdf = async () => {
    if (!activeVersion.pdfBlobRef) {
      toast.error("Generate a PDF before sharing.");
      return;
    }

    setPdfAction("share");

    try {
      const storedPdf = await proposalPdfService.getStoredPdf(activeVersion);

      if (!storedPdf) {
        toast.error("The stored PDF could not be found.");
        return;
      }

      const shared = await pdfExportService.shareBlob(storedPdf.blob, storedPdf.filename);

      if (shared) {
        await proposalPdfService.recordShare(detail.proposal, activeVersion);
        toast.success("PDF shared.");
      } else {
        pdfExportService.downloadBlob(storedPdf.blob, storedPdf.filename);
        await proposalPdfService.recordDownload(detail.proposal, activeVersion);
        toast.success("Share is unavailable on this device. PDF download started instead.");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to share the PDF.");
    } finally {
      setPdfAction(null);
    }
  };

  const handleSubmitSignature = async (values: ProposalSigningFormValues) => {
    setPdfAction("sign");

    try {
      const result = await proposalSigningService.signProposal({
        proposal: detail.proposal,
        version: activeVersion,
        addOns: activeAddOns,
        signerName: values.signerName,
        signerEmail: values.signerEmail,
        signerTitle: values.signerTitle,
        signatureDataUrl: values.signatureDataUrl,
      });

      replacePreviewUrl(
        pdfExportService.openBlob(result.signedPdf.blob),
        "signed-pdf",
        result.signedPdf.generatedAt,
      );
      setSigningDialogOpen(false);
      setActiveTab("preview");
      setOnboardingDefaults({
        preferredStartDate: latestOnboardingDetails?.preferredStartDate || activeVersion.startDate || "",
        alarmEntryNotes: latestOnboardingDetails?.alarmEntryNotes || "",
        specialInstructions: latestOnboardingDetails?.specialInstructions || "",
      });
      setOnboardingDialogOpen(true);
      toast.success("Proposal signed and locked.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to sign the proposal.");
    } finally {
      setPdfAction(null);
    }
  };

  const handleClearSignature = () => {
    void proposalSigningService.recordSignatureCleared(detail.proposal, activeVersion);
  };

  const handleSaveOnboarding = async (values: ProposalOnboardingFormValues) => {
    setOnboardingSubmitting(true);

    try {
      await onboardingDetailsService.saveForProposalVersion({
        proposal: detail.proposal,
        version: activeVersion,
        preferredStartDate: values.preferredStartDate,
        alarmEntryNotes: values.alarmEntryNotes,
        specialInstructions: values.specialInstructions,
      });
      setOnboardingDialogOpen(false);
      toast.success("Onboarding details saved.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save onboarding details.");
    } finally {
      setOnboardingSubmitting(false);
    }
  };

  const handleViewSignedPdf = async () => {
    if (!activeVersion.signedPdfBlobRef) {
      toast.error("No signed PDF is stored for this version yet.");
      return;
    }

    setPdfAction("signed-view");

    try {
      const storedPdf = await proposalSigningService.getStoredSignedPdf(activeVersion);

      if (!storedPdf) {
        toast.error("The signed PDF could not be found.");
        return;
      }

      replacePreviewUrl(
        pdfExportService.openBlob(storedPdf.blob),
        "signed-pdf",
        activeVersion.signedPdfGeneratedAt || storedPdf.updatedAt,
      );
      setActiveTab("preview");
      await proposalSigningService.recordSignedPdfView(detail.proposal, activeVersion);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to open the signed PDF.");
    } finally {
      setPdfAction(null);
    }
  };

  const handleDownloadSignedPdf = async () => {
    if (!activeVersion.signedPdfBlobRef) {
      toast.error("No signed PDF is stored for this version yet.");
      return;
    }

    setPdfAction("signed-download");

    try {
      const storedPdf = await proposalSigningService.getStoredSignedPdf(activeVersion);

      if (!storedPdf) {
        toast.error("The signed PDF could not be found.");
        return;
      }

      pdfExportService.downloadBlob(storedPdf.blob, storedPdf.filename);
      await proposalSigningService.recordSignedPdfDownload(detail.proposal, activeVersion);
      toast.success("Signed PDF download started.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to download the signed PDF.");
    } finally {
      setPdfAction(null);
    }
  };

  const handleShareSignedPdf = async () => {
    if (!activeVersion.signedPdfBlobRef) {
      toast.error("No signed PDF is stored for this version yet.");
      return;
    }

    setPdfAction("signed-share");

    try {
      const storedPdf = await proposalSigningService.getStoredSignedPdf(activeVersion);

      if (!storedPdf) {
        toast.error("The signed PDF could not be found.");
        return;
      }

      const shared = await pdfExportService.shareBlob(storedPdf.blob, storedPdf.filename);

      if (shared) {
        await proposalSigningService.recordSignedPdfShare(detail.proposal, activeVersion);
        toast.success("Signed PDF shared.");
      } else {
        pdfExportService.downloadBlob(storedPdf.blob, storedPdf.filename);
        await proposalSigningService.recordSignedPdfDownload(detail.proposal, activeVersion);
        toast.success("Share is unavailable on this device. Signed PDF download started instead.");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to share the signed PDF.");
    } finally {
      setPdfAction(null);
    }
  };

  const handleDuplicateSignedVersion = async () => {
    if (form.formState.isDirty) {
      toast.error("Save the current version before duplicating it.");
      return;
    }

    try {
      const version = await proposalSigningService.duplicateSignedVersionToDraft(
        detail.proposal,
        activeVersion,
      );
      setSelectedVersionId(version.id);
      setActiveTab("overview");
      toast.success(`Created editable draft version ${version.versionNumber} from the signed proposal.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to duplicate the signed version.");
    }
  };

  return (
    <div className="space-y-6">
      <PageIntro
        eyebrow="Proposal Workspace"
        title={detail.proposal.proposalNumber}
        description="Refine the proposal draft, manage version history, capture onsite approval, and preserve the signed proposal trail from tablet signature through onboarding handoff."
        actions={
          <>
            <Button
              size="lg"
              onClick={() => openSendDialog()}
              disabled={form.formState.isDirty || user?.authMode !== "cloud" || isSignedVersion}
            >
              <Mail className="size-4" />
              {sendActionLabel}
            </Button>
            {detail.walkthrough ? (
              <Button asChild size="lg" variant="outline">
                <Link href={`/walkthroughs/${detail.walkthrough.id}`}>Open Walkthrough</Link>
              </Button>
            ) : null}
            {isSignedVersion ? (
              <Button size="lg" variant="outline" onClick={handleDuplicateSignedVersion}>
                <Copy className="size-4" />
                Duplicate Signed Version
              </Button>
            ) : (
              <Button size="lg" variant="outline" onClick={handleDuplicateVersion}>
                <Copy className="size-4" />
                Duplicate Version
              </Button>
            )}
            {!isLocked ? (
              <Button size="lg" variant="outline" onClick={handleLockVersion}>
                <Lock className="size-4" />
                Lock Version
              </Button>
            ) : null}
          </>
        }
      />

      <div className="sticky top-[5.4rem] z-20 rounded-[1.75rem] border border-white/80 bg-white/94 p-3 shadow-[0_24px_60px_-36px_rgba(15,42,51,0.45)] backdrop-blur-xl">
        <div className="space-y-4">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <StatusBadge status={detail.proposal.status} />
              <Badge variant="secondary">V{activeVersion.versionNumber}</Badge>
              {currentVersionIsLatest ? <Badge variant="outline">Current Version</Badge> : <Badge variant="outline">Historical View</Badge>}
              {isLocked ? <Badge variant="outline">Locked</Badge> : <Badge variant="outline">Editable</Badge>}
              {isSignedVersion ? <Badge variant="secondary">Signed Artifact</Badge> : null}
              {form.formState.isDirty ? <Badge variant="outline">Unsaved Changes</Badge> : <Badge variant="secondary">Saved Locally</Badge>}
              {pricingPreview.totalSnapshot !== "No pricing entered" ? <Badge variant="outline">{pricingPreview.totalSnapshot}</Badge> : null}
              {reminderCounts.open > 0 ? (
                <Badge variant="outline" className="gap-1">
                  <BellRing className="size-3" />
                  {reminderCounts.open} open reminder{reminderCounts.open === 1 ? "" : "s"}
                </Badge>
              ) : null}
            </div>

            <div className="flex flex-wrap gap-2">
              {workspaceTabs.map((tab) => (
                <TabButton
                  key={tab.id}
                  active={activeTab === tab.id}
                  label={tab.label}
                  onClick={() => setActiveTab(tab.id)}
                />
              ))}
            </div>
          </div>

          {expirationState.isSoon || expirationState.isExpired ? (
            <div
              className={cn(
                "rounded-[1.5rem] border p-4 text-sm",
                expirationState.isExpired
                  ? "border-destructive/30 bg-destructive/8 text-destructive"
                  : "border-amber-200 bg-amber-50 text-amber-800",
              )}
            >
              <div className="flex items-start gap-3">
                <TriangleAlert className="mt-0.5 size-4" />
                <p>{expirationState.label}. Review dates before delivery.</p>
              </div>
            </div>
          ) : null}

          {isLocked ? (
            <div className="rounded-[1.5rem] border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              <div className="flex items-start gap-3">
                <TriangleAlert className="mt-0.5 size-4" />
                <p>
                  {isSignedVersion
                    ? "This version is signed and locked. Duplicate it into a new draft if the client needs revisions."
                    : "This version is locked and read-only. Duplicate it to continue editing."}
                </p>
              </div>
            </div>
          ) : null}

          {latestSignature ? (
            <div className="rounded-[1.5rem] border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 size-4" />
                <p>
                  Signed by {latestSignature.signerName}
                  {latestSignature.signerTitle ? `, ${latestSignature.signerTitle}` : ""} on{" "}
                  {formatDateTime(latestSignature.signedAt)}
                  {latestSignedSourceLabel ? ` via ${latestSignedSourceLabel.toLowerCase()}.` : "."}
                </p>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <Card className="border-white/80 bg-white/88">
        <CardHeader className="border-b border-border/60">
          <CardTitle>Version History</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 px-5 py-5 md:grid-cols-2 xl:grid-cols-4">
          {detail.versions
            .slice()
            .sort((left, right) => right.versionNumber - left.versionNumber)
            .map((version) => (
              <VersionCard
                key={version.id}
                version={version}
                active={version.id === activeVersion.id}
                isCurrent={version.id === detail.proposal.currentVersionId}
                onSelect={() => {
                  if (form.formState.isDirty) {
                    const shouldSwitch = window.confirm(
                      "You have unsaved changes. Switch versions anyway?",
                    );

                    if (!shouldSwitch) {
                      return;
                    }
                  }

                  setSelectedVersionId(version.id);
                }}
              />
            ))}
        </CardContent>
      </Card>

      <fieldset
        disabled={isLocked && !["review", "preview", "reminders"].includes(activeTab)}
        className="space-y-6 disabled:opacity-100"
      >
        {activeTab === "overview" ? (
          <div className="grid gap-6 xl:grid-cols-[1.06fr_0.94fr]">
            <FormSection
              title="Overview"
              description="Shape proposal type, cadence, dates, and the working commercial summary for this version."
            >
              <div className="space-y-6">
                <div className="grid gap-5 md:grid-cols-2">
                  <div>
                    <Label>Proposal Number</Label>
                    <Input className="mt-2" value={detail.proposal.proposalNumber} readOnly />
                  </div>
                  <div>
                    <Label>Status</Label>
                    <div className="mt-2 flex flex-wrap items-center gap-3">
                      <StatusBadge status={detail.proposal.status} />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          if (form.formState.isDirty) {
                            toast.error("Save current changes before changing status.");
                            return;
                          }

                          setPendingStatus(detail.proposal.status);
                          setLostReasonNote(detail.proposal.lostReasonNote);
                          setStatusDialogOpen(true);
                        }}
                      >
                        <FileCheck2 className="size-4" />
                        Mark Status
                      </Button>
                    </div>
                  </div>
                  <div>
                    <Label>Client</Label>
                    <Input className="mt-2" value={detail.client?.companyName ?? "Client missing"} readOnly />
                  </div>
                  <div>
                    <Label>Location</Label>
                    <Input
                      className="mt-2"
                      value={compactAddress(detail.location?.serviceAddress ?? "")}
                      readOnly
                    />
                  </div>
                  <div className="md:col-span-2">
                    <Label>Linked Walkthrough</Label>
                    <Input
                      className="mt-2"
                      value={
                        detail.walkthrough
                          ? `${detail.walkthrough.id} · ${detail.walkthrough.status}`
                          : "Walkthrough missing"
                      }
                      readOnly
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <Label>Proposal Type</Label>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {proposalTemplateTypes.map((type) => (
                        <Button
                          key={type}
                          type="button"
                          size="sm"
                          variant={formValues.templateType === type ? "default" : "outline"}
                          onClick={() => form.setValue("templateType", type, { shouldDirty: true })}
                        >
                          {type}
                        </Button>
                      ))}
                    </div>
                    <FieldError message={form.formState.errors.templateType?.message} />
                  </div>

                  <div>
                    <Label>Proposal Length</Label>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {proposalLengthTypes.map((type) => (
                        <Button
                          key={type}
                          type="button"
                          size="sm"
                          variant={formValues.proposalLengthType === type ? "default" : "outline"}
                          onClick={() => form.setValue("proposalLengthType", type, { shouldDirty: true })}
                        >
                          {type}
                        </Button>
                      ))}
                    </div>
                    <FieldError message={form.formState.errors.proposalLengthType?.message} />
                  </div>
                </div>

                <div className="grid gap-5 md:grid-cols-2">
                  <div>
                    <Label htmlFor="serviceType">Service Type</Label>
                    <Input id="serviceType" className="mt-2" {...form.register("serviceType")} />
                  </div>
                  <div>
                    <Label>Frequency</Label>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {walkthroughFrequencyOptions.map((option) => (
                        <Button
                          key={option}
                          type="button"
                          size="sm"
                          variant={formValues.frequency === option ? "default" : "outline"}
                          onClick={() => form.setValue("frequency", option, { shouldDirty: true })}
                        >
                          {option}
                        </Button>
                      ))}
                    </div>
                  </div>
                  {formValues.frequency === "Custom" ? (
                    <div className="md:col-span-2">
                      <Label htmlFor="frequencyCustom">Custom Frequency</Label>
                      <Input
                        id="frequencyCustom"
                        className="mt-2"
                        {...form.register("frequencyCustom")}
                      />
                    </div>
                  ) : null}
                  <div>
                    <Label htmlFor="startDate">Start Date</Label>
                    <Input id="startDate" type="date" className="mt-2" {...form.register("startDate")} />
                  </div>
                  <div>
                    <Label htmlFor="expirationDate">Expiration Date</Label>
                    <Input id="expirationDate" type="date" className="mt-2" {...form.register("expirationDate")} />
                  </div>
                </div>
              </div>
            </FormSection>

            <div className="space-y-6">
              <FormSection
                title="Working Snapshot"
                description="Quick proposal signals while refining pricing, terms, and reminders."
              >
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                      Price Snapshot
                    </p>
                    <p className="mt-3 text-xl text-foreground">{pricingPreview.totalSnapshot}</p>
                  </div>
                  <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                      Add-Ons
                    </p>
                    <p className="mt-3 text-xl text-foreground">{formValues.addOns.length}</p>
                  </div>
                  <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                      Terms Template
                    </p>
                    <p className="mt-3 text-xl text-foreground">
                      {formValues.termsTitleSnapshot || "Not selected"}
                    </p>
                  </div>
                  <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                      Reminders
                    </p>
                    <p className="mt-3 text-xl text-foreground">{reminderCounts.open}</p>
                  </div>
                </div>
              </FormSection>

              <FormSection
                title="Version Notes"
                description="Client-facing and internal notes stay version-specific so history remains trustworthy."
              >
                <div className="space-y-5">
                  <div>
                    <Label htmlFor="clientNotes">Client Notes</Label>
                    <Textarea
                      id="clientNotes"
                      className="mt-2 min-h-28"
                      {...form.register("clientNotes")}
                    />
                  </div>
                  <div>
                    <Label htmlFor="internalNotes">Internal Notes</Label>
                    <Textarea
                      id="internalNotes"
                      className="mt-2 min-h-28"
                      {...form.register("internalNotes")}
                    />
                  </div>
                </div>
              </FormSection>

              <FormSection
                title="Version Context"
                description="Proposal numbers stay stable. Expiration and walkthrough linkage remain visible while editing."
              >
                <div className="space-y-3 text-sm text-muted-foreground">
                  <p>Created {formatDateTime(activeVersion.createdAt)}</p>
                  <p>Last updated {formatDateTime(activeVersion.updatedAt)}</p>
                  <p>{expirationState.label}</p>
                  {detail.walkthrough ? (
                    <p>
                      Source walkthrough: {detail.walkthrough.status} from{" "}
                      {formatDateTime(detail.walkthrough.updatedAt)}
                    </p>
                  ) : null}
                </div>
              </FormSection>
            </div>
          </div>
        ) : null}

        {activeTab === "scope" ? (
          <div className="space-y-6">
            <FormSection
              title="Scope Builder"
              description="Start from walkthrough data and service selections, then refine the structured scope manually."
            >
              <div className="space-y-6">
                <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
                  <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                    <div>
                      <p className="font-medium text-foreground">Service Library Influence</p>
                      <p className="text-sm leading-6 text-muted-foreground">
                        Select service entries that should shape the generated scope and optional add-on language.
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const shouldRegenerate = window.confirm(
                          "Regenerate the scope from the walkthrough and current selections? Manual edits will be replaced.",
                        );

                        if (!shouldRegenerate || !detail.walkthrough) {
                          return;
                        }

                        const generated = scopeGenerationService.generateScope({
                          walkthrough: detail.walkthrough,
                          areas: detail.walkthroughAreas,
                          serviceLibrary: detail.serviceLibrary,
                          templateType: formValues.templateType,
                          addOns: formValues.addOns.map((addOn) => ({
                            id: addOn.id,
                            proposalVersionId: activeVersion.id,
                            type: addOn.type,
                            label: addOn.label,
                            description: addOn.description,
                            amount: parseProposalNumericInput(addOn.amount),
                            quantity: parseProposalNumericInput(addOn.quantity),
                            unit: addOn.unit,
                            includedInClientView: addOn.includedInClientView,
                            createdAt: "",
                            updatedAt: "",
                          })),
                          frequency: formValues.frequency,
                          clientFacingNotes: formValues.clientNotes,
                          selectedServiceLibraryIds: formValues.selectedServiceLibraryIds,
                        });

                        form.setValue("scopeSummary", generated.scopeSummary, { shouldDirty: true });
                        form.setValue(
                          "scopeSections",
                          generated.sections.map((section, index) => toScopeSectionFormValues(section, index)),
                          { shouldDirty: true },
                        );
                        form.setValue(
                          "selectedServiceLibraryIds",
                          generated.draftSnapshot.selectedServiceLibraryIds,
                          { shouldDirty: true },
                        );
                        toast.success("Scope regenerated from the source walkthrough data.");
                      }}
                    >
                      <Sparkles className="size-4" />
                      Regenerate
                    </Button>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {detail.serviceLibrary.filter((service) => service.active).map((service) => {
                      const selected = formValues.selectedServiceLibraryIds.includes(service.id);

                      return (
                        <Button
                          key={service.id}
                          type="button"
                          size="sm"
                          variant={selected ? "default" : "outline"}
                          onClick={() => {
                            const next = selected
                              ? formValues.selectedServiceLibraryIds.filter((id) => id !== service.id)
                              : [...formValues.selectedServiceLibraryIds, service.id];
                            form.setValue("selectedServiceLibraryIds", next, { shouldDirty: true });
                          }}
                        >
                          {service.name}
                        </Button>
                      );
                    })}
                  </div>

                  <div className="mt-4 grid gap-3 md:grid-cols-2">
                    <div className="rounded-[1.25rem] border border-border/70 bg-white p-4 text-sm text-muted-foreground">
                      <p className="font-medium text-foreground">Generation Snapshot</p>
                      <p className="mt-2">Generated {formatDateTime(draftSnapshot.generatedAt)}</p>
                      <p>Source walkthrough status: {draftSnapshot.sourceWalkthroughStatus || "Not set"}</p>
                    </div>
                    <div className="rounded-[1.25rem] border border-border/70 bg-white p-4 text-sm text-muted-foreground">
                      <p className="font-medium text-foreground">Generation Notes</p>
                      {draftSnapshot.scopeGenerationNotes.length > 0 ? (
                        <div className="mt-2 space-y-2">
                          {draftSnapshot.scopeGenerationNotes.map((note) => (
                            <p key={note}>{note}</p>
                          ))}
                        </div>
                      ) : (
                        <p className="mt-2">No scope generation notes recorded yet.</p>
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <Label htmlFor="scopeSummary">Scope Summary</Label>
                  <Textarea
                    id="scopeSummary"
                    className="mt-2 min-h-32"
                    placeholder="Concise client-facing scope summary"
                    {...form.register("scopeSummary")}
                  />
                </div>

                <div className="space-y-4">
                  {scopeSectionsFieldArray.fields.map((section, index) => (
                    <ProposalScopeSectionEditor
                      key={section.id}
                      control={form.control}
                      register={form.register}
                      index={index}
                      canMoveUp={index > 0}
                      canMoveDown={index < scopeSectionsFieldArray.fields.length - 1}
                      onMoveUp={() => scopeSectionsFieldArray.move(index, index - 1)}
                      onMoveDown={() => scopeSectionsFieldArray.move(index, index + 1)}
                      onRemove={() => scopeSectionsFieldArray.remove(index)}
                      disabled={isLocked}
                    />
                  ))}
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const section = createProposalScopeSection("", [""]);
                    scopeSectionsFieldArray.append(
                      toScopeSectionFormValues(section, scopeSectionsFieldArray.fields.length),
                    );
                  }}
                >
                  <Plus className="size-4" />
                  Add Section
                </Button>
              </div>
            </FormSection>
          </div>
        ) : null}

        {activeTab === "pricing" ? (
          <div className="space-y-6">
            <CollapsiblePanel
              title="Pricing Assistant"
              description="Internal-only guidance from the walkthrough, pricing templates, and current proposal inputs. This advises the quote but does not lock it."
            >
              <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
                <div className="space-y-4">
                  <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
                      Facility Inputs
                    </p>
                    <div className="mt-3 grid gap-2 text-sm text-muted-foreground">
                      <p>Building type: {detail.walkthrough?.buildingType || detail.location?.buildingType || "Not set"}</p>
                      <p>Square footage: {detail.walkthrough?.squareFootage?.toLocaleString() || detail.location?.squareFootage?.toLocaleString() || "Not set"}</p>
                      <p>Condition: {detail.walkthrough?.conditionOverall || "Not set"}</p>
                      <p>
                        Frequency:{" "}
                        {formValues.frequency === "Custom"
                          ? formValues.frequencyCustom || "Custom not defined"
                          : formValues.frequency || "Not set"}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
                      Matched Pricing Guidance
                    </p>
                    <div className="mt-3 space-y-2 text-sm text-muted-foreground">
                      {walkthroughAssistant?.matchedTemplateSummaries.length ? (
                        walkthroughAssistant.matchedTemplateSummaries.map((summary) => (
                          <p key={summary}>{summary}</p>
                        ))
                      ) : (
                        <p>No pricing template matches were captured on the walkthrough.</p>
                      )}
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {walkthroughAssistant?.recommendedRangeMin != null &&
                      walkthroughAssistant?.recommendedRangeMax != null ? (
                        <Badge variant="outline">
                          Suggested range {formatCurrency(walkthroughAssistant.recommendedRangeMin)} -{" "}
                          {formatCurrency(walkthroughAssistant.recommendedRangeMax)}
                        </Badge>
                      ) : null}
                      {walkthroughAssistant?.estimatedLaborHours != null ? (
                        <Badge variant="secondary">
                          {walkthroughAssistant.estimatedLaborHours} est. labor hours
                        </Badge>
                      ) : null}
                      {walkthroughAssistant?.targetMargin != null ? (
                        <Badge variant="secondary">
                          Target margin {walkthroughAssistant.targetMargin}%
                        </Badge>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
                      Specialty Conditions
                    </p>
                    <div className="mt-3 space-y-2 text-sm text-muted-foreground">
                      {walkthroughAssistant?.specialtyConditions.length ? (
                        walkthroughAssistant.specialtyConditions.map((condition) => (
                          <p key={condition}>{condition}</p>
                        ))
                      ) : (
                        <p>No specialty conditions flagged yet.</p>
                      )}
                    </div>
                  </div>

                  <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
                      Area Context
                    </p>
                    <div className="mt-3 space-y-2 text-sm text-muted-foreground">
                      {detail.walkthroughAreas.length > 0 ? (
                        detail.walkthroughAreas.map((area) => (
                          <p key={area.id}>
                            {area.areaType}: {area.count ?? 0} · {area.floorType || "Floor not set"} ·{" "}
                            {area.notes || "No notes"}
                          </p>
                        ))
                      ) : (
                        <p>No walkthrough areas captured.</p>
                      )}
                    </div>
                  </div>

                  {isBelowRecommendedRange ? (
                    <div className="rounded-[1.5rem] border border-destructive/30 bg-destructive/8 p-4 text-sm text-destructive">
                      <div className="flex items-start gap-3">
                        <TriangleAlert className="mt-0.5 size-4" />
                        <p>
                          The current proposal total is below the suggested range and may miss the target margin guidance.
                        </p>
                      </div>
                    </div>
                  ) : null}

                  <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
                      Advisor Notes
                    </p>
                    <div className="mt-3 space-y-2 text-sm text-muted-foreground">
                      {walkthroughAssistant?.suggestionNotes.length ? (
                        walkthroughAssistant.suggestionNotes.map((note) => <p key={note}>{note}</p>)
                      ) : (
                        <p>No internal advisor notes are available yet.</p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </CollapsiblePanel>

            <FormSection
              title="Manual Pricing Builder"
              description="Proposal pricing can diverge from the walkthrough. Keep the internal breakdown rich and the client-facing total simple."
            >
              <div className="grid gap-6 xl:grid-cols-[1.02fr_0.98fr]">
                <div className="space-y-5">
                  <div className="grid gap-4 md:grid-cols-2">
                    <div>
                      <Label htmlFor="basePrice">Recurring Monthly Price</Label>
                      <Input id="basePrice" type="number" className="mt-2" {...form.register("basePrice")} />
                    </div>
                    <div>
                      <Label htmlFor="oneTimePrice">One-Time Price</Label>
                      <Input id="oneTimePrice" type="number" className="mt-2" {...form.register("oneTimePrice")} />
                    </div>
                    <div>
                      <Label htmlFor="startupFee">Startup Fee</Label>
                      <Input id="startupFee" type="number" className="mt-2" {...form.register("startupFee")} />
                    </div>
                    <div>
                      <Label htmlFor="consumablesCharge">Consumables Charge</Label>
                      <Input id="consumablesCharge" type="number" className="mt-2" {...form.register("consumablesCharge")} />
                    </div>
                  </div>

                  <div className="grid gap-4 md:grid-cols-[0.9fr_1.1fr]">
                    <div>
                      <Label>Discount Type</Label>
                      <Controller
                        control={form.control}
                        name="discountType"
                        render={({ field }) => (
                          <div className="mt-2">
                            <Select value={field.value} onValueChange={field.onChange}>
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="fixed">Fixed</SelectItem>
                                <SelectItem value="percent">Percent</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        )}
                      />
                    </div>
                    <div>
                      <Label htmlFor="discountValue">Discount Value</Label>
                      <Input id="discountValue" type="number" className="mt-2" {...form.register("discountValue")} />
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="discountReason">Discount Reason</Label>
                    <Input
                      id="discountReason"
                      className="mt-2"
                      placeholder="Optional internal pricing note"
                      {...form.register("discountReason")}
                    />
                  </div>

                  <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <p className="font-medium text-foreground">Tax</p>
                        <p className="text-sm leading-6 text-muted-foreground">
                          Optional and kept separate from the core proposal price.
                        </p>
                      </div>
                      <Controller
                        control={form.control}
                        name="taxEnabled"
                        render={({ field }) => (
                          <Switch checked={field.value} onCheckedChange={field.onChange} />
                        )}
                      />
                    </div>
                    {formValues.taxEnabled ? (
                      <div className="mt-4">
                        <Label htmlFor="taxRate">Tax Rate (%)</Label>
                        <Input id="taxRate" type="number" className="mt-2" {...form.register("taxRate")} />
                      </div>
                    ) : null}
                  </div>
                </div>

                <div className="space-y-5">
                  <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
                    <div className="flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between">
                      <div>
                        <p className="font-medium text-foreground">Proposal Add-Ons</p>
                        <p className="text-sm leading-6 text-muted-foreground">
                          Add, remove, or refine line items without mutating the source walkthrough pricing draft.
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => addOnsFieldArray.append(createEmptyProposalAddOnForm())}
                      >
                        <Plus className="size-4" />
                        Add Custom
                      </Button>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {defaultAddOnCatalog.map((label) => (
                        <Button
                          key={label}
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => addOnsFieldArray.append(createEmptyProposalAddOnForm(label))}
                        >
                          {label}
                        </Button>
                      ))}
                    </div>

                    <div className="mt-4 space-y-4">
                      {addOnsFieldArray.fields.length > 0 ? (
                        addOnsFieldArray.fields.map((field, index) => (
                          <div key={field.id} className="rounded-[1.25rem] border border-border/70 bg-white p-4">
                            <div className="flex items-center justify-between gap-3">
                              <p className="font-medium text-foreground">Add-On {index + 1}</p>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => addOnsFieldArray.remove(index)}
                              >
                                Remove
                              </Button>
                            </div>
                            <div className="mt-4 grid gap-4 md:grid-cols-2">
                              <div>
                                <Label>Type</Label>
                                <Controller
                                  control={form.control}
                                  name={`addOns.${index}.type`}
                                  render={({ field }) => (
                                    <div className="mt-2">
                                      <Select value={field.value} onValueChange={field.onChange}>
                                        <SelectTrigger>
                                          <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                          {defaultAddOnCatalog.map((label) => (
                                            <SelectItem key={label} value={label}>
                                              {label}
                                            </SelectItem>
                                          ))}
                                        </SelectContent>
                                      </Select>
                                    </div>
                                  )}
                                />
                              </div>
                              <div>
                                <Label htmlFor={`addon-label-${field.id}`}>Label</Label>
                                <Input
                                  id={`addon-label-${field.id}`}
                                  className="mt-2"
                                  {...form.register(`addOns.${index}.label`)}
                                />
                              </div>
                              <div className="md:col-span-2">
                                <Label htmlFor={`addon-description-${field.id}`}>Description</Label>
                                <Textarea
                                  id={`addon-description-${field.id}`}
                                  className="mt-2 min-h-24"
                                  {...form.register(`addOns.${index}.description`)}
                                />
                              </div>
                              <div>
                                <Label htmlFor={`addon-amount-${field.id}`}>Amount</Label>
                                <Input
                                  id={`addon-amount-${field.id}`}
                                  type="number"
                                  className="mt-2"
                                  {...form.register(`addOns.${index}.amount`)}
                                />
                              </div>
                              <div className="grid gap-4 md:grid-cols-2">
                                <div>
                                  <Label htmlFor={`addon-quantity-${field.id}`}>Quantity</Label>
                                  <Input
                                    id={`addon-quantity-${field.id}`}
                                    type="number"
                                    className="mt-2"
                                    {...form.register(`addOns.${index}.quantity`)}
                                  />
                                </div>
                                <div>
                                  <Label htmlFor={`addon-unit-${field.id}`}>Unit</Label>
                                  <Input
                                    id={`addon-unit-${field.id}`}
                                    className="mt-2"
                                    {...form.register(`addOns.${index}.unit`)}
                                  />
                                </div>
                              </div>
                              <div className="md:col-span-2">
                                <Controller
                                  control={form.control}
                                  name={`addOns.${index}.includedInClientView`}
                                  render={({ field }) => (
                                    <div className="flex items-center justify-between rounded-[1.25rem] border border-border/70 bg-background/75 px-4 py-4">
                                      <div>
                                        <p className="font-medium text-foreground">Include In Client View</p>
                                        <p className="text-sm leading-6 text-muted-foreground">
                                          Turn this off to keep the line item internal-only.
                                        </p>
                                      </div>
                                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                                    </div>
                                  )}
                                />
                              </div>
                            </div>
                          </div>
                        ))
                      ) : (
                        <p className="text-sm leading-6 text-muted-foreground">No add-ons added yet.</p>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                <Card className="border-white/80 bg-white">
                  <CardHeader className="border-b border-border/60">
                    <CardTitle>Client-Facing Monthly</CardTitle>
                  </CardHeader>
                  <CardContent className="px-5 py-5">
                    <p className="font-heading text-4xl text-foreground">{formatCurrency(pricingPreview.monthlyTotal)}</p>
                  </CardContent>
                </Card>
                <Card className="border-white/80 bg-white">
                  <CardHeader className="border-b border-border/60">
                    <CardTitle>Client-Facing One-Time</CardTitle>
                  </CardHeader>
                  <CardContent className="px-5 py-5">
                    <p className="font-heading text-4xl text-foreground">{formatCurrency(pricingPreview.oneTimeTotal)}</p>
                  </CardContent>
                </Card>
                <Card className="border-white/80 bg-white">
                  <CardHeader className="border-b border-border/60">
                    <CardTitle>Startup Fee</CardTitle>
                  </CardHeader>
                  <CardContent className="px-5 py-5">
                    <p className="font-heading text-4xl text-foreground">{formatCurrency(pricingPreview.startupFee)}</p>
                  </CardContent>
                </Card>
                <Card className="border-white/80 bg-white">
                  <CardHeader className="border-b border-border/60">
                    <CardTitle>Client View Total</CardTitle>
                  </CardHeader>
                  <CardContent className="px-5 py-5">
                    <p className="font-heading text-4xl text-foreground">{formatCurrency(pricingPreview.grandTotal)}</p>
                  </CardContent>
                </Card>
              </div>

              <div className="mt-6 grid gap-4 xl:grid-cols-2">
                <Card className="border-white/80 bg-white">
                  <CardHeader className="border-b border-border/60">
                    <CardTitle>Internal Breakdown</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 px-5 py-5 text-sm text-muted-foreground">
                    <p>Recurring base: {formatCurrency(pricingPreview.recurringBase)}</p>
                    <p>One-time base: {formatCurrency(pricingPreview.oneTimeBase)}</p>
                    <p>Consumables: {formatCurrency(pricingPreview.consumablesCharge)}</p>
                    <p>Add-ons total: {formatCurrency(pricingPreview.addOnsTotal)}</p>
                    <p>Discount: {formatCurrency(pricingPreview.discountAmount)}</p>
                    <p>Tax: {formatCurrency(pricingPreview.taxAmount)}</p>
                    <p>Grand total: {formatCurrency(pricingPreview.grandTotal)}</p>
                  </CardContent>
                </Card>
                <Card className="border-white/80 bg-white">
                  <CardHeader className="border-b border-border/60">
                    <CardTitle>Pricing Guidance</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 px-5 py-5 text-sm text-muted-foreground">
                    <p>Monthly total: {formatCurrency(pricingPreview.monthlyTotal)}</p>
                    <p>One-time total: {formatCurrency(pricingPreview.oneTimeTotal)}</p>
                    <p>Visible add-ons: {formatCurrency(pricingPreview.clientVisibleAddOnTotal)}</p>
                    <p>Snapshot: {pricingPreview.totalSnapshot}</p>
                    {walkthroughAssistant?.recommendedRangeMin != null &&
                    walkthroughAssistant?.recommendedRangeMax != null ? (
                      <p>
                        Recommended range: {formatCurrency(walkthroughAssistant.recommendedRangeMin)} -{" "}
                        {formatCurrency(walkthroughAssistant.recommendedRangeMax)}
                      </p>
                    ) : (
                      <p>Recommended range: Not available</p>
                    )}
                  </CardContent>
                </Card>
              </div>
            </FormSection>
          </div>
        ) : null}

        {activeTab === "terms" ? (
          <div className="grid gap-6 xl:grid-cols-[0.92fr_1.08fr]">
            <FormSection
              title="Terms Template Selection"
              description="Choose a reusable template, then store an editable snapshot on this proposal version."
            >
              <div className="space-y-5">
                <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
                  <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                    <div>
                      <p className="font-medium text-foreground">Recommended Template Type</p>
                      <p className="text-sm leading-6 text-muted-foreground">
                        Based on the current proposal structure, {recommendedTermsType} terms are the best fit.
                      </p>
                    </div>
                    <Button type="button" size="sm" variant="outline" onClick={openNewTermsTemplateDialog}>
                      <Plus className="size-4" />
                      New Template
                    </Button>
                  </div>
                </div>

                <div className="space-y-3">
                  {recommendedTermsTemplates.length > 0 ? (
                    recommendedTermsTemplates.map((template) => {
                      const selected = formValues.termsTemplateId === template.id;

                      return (
                        <div
                          key={template.id}
                          className={cn(
                            "rounded-[1.5rem] border p-4",
                            selected ? "border-primary bg-primary/5" : "border-border/70 bg-background/75",
                          )}
                        >
                          <div className="flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="font-medium text-foreground">{template.title}</p>
                                <Badge variant="secondary">{template.type}</Badge>
                                {!template.active ? <Badge variant="outline">Inactive</Badge> : null}
                              </div>
                              <p className="mt-2 line-clamp-4 text-sm leading-6 text-muted-foreground">
                                {template.body}
                              </p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <Button
                                type="button"
                                size="sm"
                                variant={selected ? "default" : "outline"}
                                onClick={() => handleApplyTermsTemplate(template.id)}
                              >
                                {selected ? "Applied" : "Use Template"}
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => openEditTermsTemplateDialog(template.id)}
                              >
                                Edit
                              </Button>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="rounded-[1.5rem] border border-dashed border-border/70 bg-background/65 p-4 text-sm text-muted-foreground">
                      No active {recommendedTermsType} terms templates found. Create one to speed up future drafts.
                    </div>
                  )}
                </div>
              </div>
            </FormSection>

            <div className="space-y-6">
              <FormSection
                title="Terms Snapshot"
                description="This snapshot is preserved on the proposal version so future template edits do not rewrite historical drafts."
              >
                <div className="space-y-5">
                  <div>
                    <Label htmlFor="termsTitleSnapshot">Terms Title</Label>
                    <Input
                      id="termsTitleSnapshot"
                      className="mt-2"
                      {...form.register("termsTitleSnapshot")}
                    />
                  </div>
                  <div>
                    <Label htmlFor="termsBodySnapshot">Terms Body</Label>
                    <Textarea
                      id="termsBodySnapshot"
                      className="mt-2 min-h-72"
                      {...form.register("termsBodySnapshot")}
                    />
                  </div>
                  <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4 text-sm text-muted-foreground">
                    <p className="font-medium text-foreground">Snapshot Integrity</p>
                    <p className="mt-2">
                      Selected template ID: {formValues.termsTemplateId || "Not linked to a master template"}
                    </p>
                    <p>
                      Master template: {currentTermsTemplate ? `${currentTermsTemplate.title} (${currentTermsTemplate.type})` : "Snapshot-only terms"}
                    </p>
                  </div>
                </div>
              </FormSection>

              <FormSection
                title="Template Actions"
                description="Admin-style template management without leaving the builder."
              >
                <div className="flex flex-wrap gap-3">
                  <Button type="button" size="lg" variant="outline" onClick={openNewTermsTemplateDialog}>
                    <Plus className="size-4" />
                    Create Template
                  </Button>
                  {currentTermsTemplate ? (
                    <>
                      <Button
                        type="button"
                        size="lg"
                        variant="outline"
                        onClick={() => openEditTermsTemplateDialog(currentTermsTemplate.id)}
                      >
                        Edit Current Template
                      </Button>
                      <Button
                        type="button"
                        size="lg"
                        variant="outline"
                        onClick={async () => {
                          const shouldDeactivate = window.confirm(
                            `Deactivate ${currentTermsTemplate.title}? Existing proposal snapshots will be preserved.`,
                          );

                          if (!shouldDeactivate) {
                            return;
                          }

                          await termsTemplateService.setTemplateActive(currentTermsTemplate.id, false);
                          toast.success("Terms template deactivated.");
                        }}
                      >
                        Deactivate Template
                      </Button>
                    </>
                  ) : null}
                </div>
              </FormSection>
            </div>
          </div>
        ) : null}

        {activeTab === "review" ? (
          <div className="space-y-6">
            <FormSection
              title="Proposal Review"
              description="Review the saved proposal version, confirm PDF readiness, and generate branded client-facing output."
            >
              <div className="grid gap-4 xl:grid-cols-5">
                <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">Client</p>
                  <p className="mt-3 text-lg text-foreground">{detail.client?.companyName ?? "Missing"}</p>
                </div>
                <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">Location</p>
                  <p className="mt-3 text-lg text-foreground">{compactAddress(detail.location?.serviceAddress ?? "")}</p>
                </div>
                <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">Status</p>
                  <div className="mt-3">
                    <StatusBadge status={detail.proposal.status} />
                  </div>
                </div>
                <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">Version</p>
                  <p className="mt-3 text-lg text-foreground">V{activeVersion.versionNumber}</p>
                </div>
                <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">Approval</p>
                  <p className="mt-3 text-lg text-foreground">
                    {latestSignature ? formatDateTime(latestSignature.signedAt) : "Awaiting signature"}
                  </p>
                </div>
              </div>

              <div className="mt-6 grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
                <div className="space-y-4">
                  <Card className="border-white/80 bg-white">
                    <CardHeader className="border-b border-border/60">
                      <CardTitle>Scope Summary</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4 px-5 py-5">
                      <p className="text-sm leading-7 text-muted-foreground">
                        {formValues.scopeSummary || "No scope summary written yet."}
                      </p>
                      <div className="space-y-3">
                        {formValues.scopeSections.map((section) => (
                          <div key={section.id} className="rounded-[1.25rem] border border-border/70 bg-background/75 p-4">
                            <p className="font-medium text-foreground">{section.title || "Untitled Section"}</p>
                            <div className="mt-2 space-y-2 text-sm text-muted-foreground">
                              {section.bullets.filter((bullet) => bullet.text.trim()).length > 0 ? (
                                section.bullets
                                  .filter((bullet) => bullet.text.trim())
                                  .map((bullet) => <p key={bullet.id}>{bullet.text}</p>)
                              ) : (
                                <p>No bullets added yet.</p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="border-white/80 bg-white">
                    <CardHeader className="border-b border-border/60">
                      <CardTitle>Pricing & Terms Snapshot</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3 px-5 py-5 text-sm text-muted-foreground">
                      <p>Recurring monthly: {formatCurrency(pricingPreview.monthlyTotal)}</p>
                      <p>One-time total: {formatCurrency(pricingPreview.oneTimeTotal)}</p>
                      <p>Startup fee: {formatCurrency(pricingPreview.startupFee)}</p>
                      <p>Consumables: {formatCurrency(pricingPreview.consumablesCharge)}</p>
                      <p>Add-ons count: {formValues.addOns.length}</p>
                      <p>Terms title: {formValues.termsTitleSnapshot || "Not set"}</p>
                      <p>Open reminders: {reminderCounts.open}</p>
                    </CardContent>
                  </Card>
                </div>

                <div className="space-y-6">
                  <ProposalPdfReadinessPanel
                    readiness={pdfReadiness}
                    hasUnsavedChanges={form.formState.isDirty}
                    previewGeneratedAt={activePreviewGeneratedAt}
                    pdfGeneratedAt={activeVersion.pdfGeneratedAt}
                    previewIsStale={previewIsStale || form.formState.isDirty}
                    generatedPdfIsStale={generatedPdfIsStale}
                    isHistoricalVersion={!currentVersionIsLatest}
                    isLockedVersion={isLocked}
                  />

                    <ProposalSignatureReadinessPanel
                      readiness={signatureReadiness}
                      hasUnsavedChanges={form.formState.isDirty}
                      isHistoricalVersion={!currentVersionIsLatest}
                      isLockedVersion={isLocked}
                    />

                    <ProposalDeliveryReadinessPanel
                      readiness={deliveryReadiness}
                      hasUnsavedChanges={form.formState.isDirty}
                      previewGeneratedAt={activePreviewGeneratedAt}
                      pdfGeneratedAt={activeVersion.pdfGeneratedAt}
                      previewIsStale={previewIsStale || form.formState.isDirty}
                      generatedPdfIsStale={generatedPdfIsStale}
                    />

                    <ProposalSigningStatusCard
                      canSign={!form.formState.isDirty && signatureReadiness.isReady}
                    isSignedVersion={isSignedVersion}
                    hasSignedPdf={hasSignedPdf}
                    activeAction={pdfAction}
                    latestSignature={latestSignature}
                    signedSourceLabel={latestSignedSourceLabel}
                    latestOnboardingDetails={latestOnboardingDetails}
                    onOpenSigning={() => void openSigningDialog()}
                    onDuplicateSignedVersion={() => void handleDuplicateSignedVersion()}
                    onViewSignedPdf={() => void handleViewSignedPdf()}
                    onDownloadSignedPdf={() => void handleDownloadSignedPdf()}
                    onShareSignedPdf={() => void handleShareSignedPdf()}
                  />
                </div>
              </div>

                <div className="mt-6 flex flex-wrap gap-3">
                  <Button type="button" size="lg" variant="outline" onClick={handleSaveDraft} disabled={isLocked}>
                    <Save className="size-4" />
                    Save Draft
                  </Button>
                  <Button
                    type="button"
                    size="lg"
                    onClick={() => openSendDialog()}
                    disabled={
                      form.formState.isDirty ||
                      user?.authMode !== "cloud" ||
                      pdfAction !== null ||
                      isSignedVersion
                    }
                  >
                    <Mail className="size-4" />
                    {sendActionLabel}
                  </Button>
                  {isSignedVersion ? (
                    <Button type="button" size="lg" variant="outline" onClick={handleDuplicateSignedVersion}>
                      <Copy className="size-4" />
                    Duplicate Signed Version to New Draft
                  </Button>
                ) : (
                  <Button type="button" size="lg" variant="outline" onClick={handleDuplicateVersion}>
                    <Copy className="size-4" />
                    Duplicate Version
                  </Button>
                )}
                <Button
                  type="button"
                  size="lg"
                  variant="outline"
                  onClick={() => {
                    if (form.formState.isDirty) {
                      toast.error("Save current changes before changing status.");
                      return;
                    }

                    setPendingStatus(detail.proposal.status);
                    setLostReasonNote(detail.proposal.lostReasonNote);
                    setStatusDialogOpen(true);
                  }}
                >
                  <FileCheck2 className="size-4" />
                  Mark Status
                </Button>
                {!isSignedVersion ? (
                  <Button
                    type="button"
                    size="lg"
                    onClick={() => void openSigningDialog()}
                    disabled={form.formState.isDirty || !signatureReadiness.isReady || pdfAction !== null}
                  >
                    <PenLine className="size-4" />
                    Sign On iPad
                  </Button>
                ) : null}
                <ProposalPdfActionBar
                  isReady={pdfReadiness.isReady}
                  hasUnsavedChanges={form.formState.isDirty}
                  hasGeneratedPdf={hasGeneratedPdf}
                  activeAction={pdfAction}
                  onGeneratePreview={() => void handleGeneratePreview()}
                  onGeneratePdf={() => void handleGeneratePdf()}
                  onViewLastPdf={() => void handleViewLastGeneratedPdf()}
                  onDownloadPdf={() => void handleDownloadPdf()}
                    onSharePdf={() => void handleSharePdf()}
                  />
                </div>

                <div className="mt-6">
                  <ProposalDeliveryHistory
                    deliveries={activeDeliveries}
                    onCopyLink={(delivery) => void handleCopySecureLink(delivery)}
                    onRevoke={(delivery) => void handleRevokeDelivery(delivery)}
                    onResend={(delivery) => handleResendDelivery(delivery)}
                  />
                </div>
              </FormSection>
            </div>
          ) : null}

        {activeTab === "preview" ? (
          <div className="space-y-6">
            <FormSection
              title="Proposal Preview"
              description="Generate the final preview from the saved proposal version, inspect the merged base proposal plus pricing appendix, and use the same pipeline for the exported PDF."
            >
              <div className="grid gap-4 xl:grid-cols-5">
                <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">Proposal</p>
                  <p className="mt-3 text-lg text-foreground">{detail.proposal.proposalNumber}</p>
                </div>
                <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">Version</p>
                  <p className="mt-3 text-lg text-foreground">V{activeVersion.versionNumber}</p>
                </div>
                <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">Status</p>
                  <div className="mt-3">
                    <StatusBadge status={detail.proposal.status} />
                  </div>
                </div>
                <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">Expiration</p>
                  <p className="mt-3 text-lg text-foreground">
                    {formValues.expirationDate ? formatDate(formValues.expirationDate) : "Not set"}
                  </p>
                </div>
                <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">Signed Artifact</p>
                  <p className="mt-3 text-lg text-foreground">
                    {hasSignedPdf ? "Available" : "Not generated"}
                  </p>
                </div>
              </div>

              <div className="mt-6 grid gap-6 xl:grid-cols-[0.92fr_1.08fr]">
                <div className="space-y-6">
                  <Card className="border-white/80 bg-white">
                    <CardHeader className="border-b border-border/60">
                      <CardTitle>Preview Mode</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4 px-5 py-5">
                      <p className="text-sm leading-6 text-muted-foreground">
                        Short and Full proposals share the same saved proposal snapshot, but render through different branded templates.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {proposalLengthTypes.map((type) => (
                          <Button
                            key={type}
                            type="button"
                            size="sm"
                            variant={formValues.proposalLengthType === type ? "default" : "outline"}
                            onClick={() => form.setValue("proposalLengthType", type, { shouldDirty: true })}
                            disabled={isLocked}
                          >
                            {type}
                          </Button>
                        ))}
                      </div>
                      {isLocked ? (
                        <p className="text-sm text-muted-foreground">
                          Locked versions keep their saved proposal length. Duplicate the version to change templates.
                        </p>
                      ) : null}
                    </CardContent>
                  </Card>

                  <ProposalPdfReadinessPanel
                    readiness={pdfReadiness}
                    hasUnsavedChanges={form.formState.isDirty}
                    previewGeneratedAt={activePreviewGeneratedAt}
                    pdfGeneratedAt={activeVersion.pdfGeneratedAt}
                    previewIsStale={previewIsStale || form.formState.isDirty}
                    generatedPdfIsStale={generatedPdfIsStale}
                    isHistoricalVersion={!currentVersionIsLatest}
                    isLockedVersion={isLocked}
                  />

                    <ProposalSignatureReadinessPanel
                      readiness={signatureReadiness}
                      hasUnsavedChanges={form.formState.isDirty}
                      isHistoricalVersion={!currentVersionIsLatest}
                      isLockedVersion={isLocked}
                    />

                    <ProposalDeliveryReadinessPanel
                      readiness={deliveryReadiness}
                      hasUnsavedChanges={form.formState.isDirty}
                      previewGeneratedAt={activePreviewGeneratedAt}
                      pdfGeneratedAt={activeVersion.pdfGeneratedAt}
                      previewIsStale={previewIsStale || form.formState.isDirty}
                      generatedPdfIsStale={generatedPdfIsStale}
                    />

                    <ProposalSigningStatusCard
                      canSign={!form.formState.isDirty && signatureReadiness.isReady}
                    isSignedVersion={isSignedVersion}
                    hasSignedPdf={hasSignedPdf}
                    activeAction={pdfAction}
                    latestSignature={latestSignature}
                    signedSourceLabel={latestSignedSourceLabel}
                    latestOnboardingDetails={latestOnboardingDetails}
                    onOpenSigning={() => void openSigningDialog()}
                    onDuplicateSignedVersion={() => void handleDuplicateSignedVersion()}
                    onViewSignedPdf={() => void handleViewSignedPdf()}
                    onDownloadSignedPdf={() => void handleDownloadSignedPdf()}
                    onShareSignedPdf={() => void handleShareSignedPdf()}
                  />

                    <ProposalPdfActionBar
                      isReady={pdfReadiness.isReady}
                      hasUnsavedChanges={form.formState.isDirty}
                      hasGeneratedPdf={hasGeneratedPdf}
                      activeAction={pdfAction}
                    onGeneratePreview={() => void handleGeneratePreview()}
                    onGeneratePdf={() => void handleGeneratePdf()}
                    onViewLastPdf={() => void handleViewLastGeneratedPdf()}
                      onDownloadPdf={() => void handleDownloadPdf()}
                      onSharePdf={() => void handleSharePdf()}
                    />

                    <Button
                      type="button"
                      size="lg"
                      onClick={() => openSendDialog()}
                      disabled={
                        form.formState.isDirty ||
                        user?.authMode !== "cloud" ||
                        pdfAction !== null ||
                        isSignedVersion
                      }
                    >
                      <Mail className="size-4" />
                      {sendActionLabel}
                    </Button>
                  </div>

                  <ProposalPdfPreviewPanel
                  previewUrl={previewUrl}
                  previewGeneratedAt={previewSource ? activePreviewGeneratedAt : ""}
                  previewSource={previewSource}
                  previewIsStale={
                    previewSource === "signed-pdf" ? false : previewIsStale || form.formState.isDirty
                  }
                  proposalLengthType={
                    form.formState.isDirty
                      ? `${formValues.proposalLengthType || activeVersion.proposalLengthType} (unsaved)`
                      : activeVersion.proposalLengthType
                    }
                  />
                </div>

                <div className="mt-6">
                  <ProposalDeliveryHistory
                    deliveries={activeDeliveries}
                    onCopyLink={(delivery) => void handleCopySecureLink(delivery)}
                    onRevoke={(delivery) => void handleRevokeDelivery(delivery)}
                    onResend={(delivery) => handleResendDelivery(delivery)}
                  />
                </div>
              </FormSection>
            </div>
          ) : null}

        {activeTab === "reminders" ? (
          <div className="grid gap-6 xl:grid-cols-[0.98fr_1.02fr]">
            <FormSection
              title="Follow-Up Reminders"
              description="Keep a lightweight reminder trail tied directly to this proposal and surface remote-close follow-up signals."
            >
              <div className="space-y-4">
                <div className="grid gap-4 md:grid-cols-3">
                  <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
                      Total
                    </p>
                    <p className="mt-3 text-3xl text-foreground">{reminderCounts.total}</p>
                  </div>
                  <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
                      Open
                    </p>
                    <p className="mt-3 text-3xl text-foreground">{reminderCounts.open}</p>
                  </div>
                  <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
                      Overdue
                    </p>
                    <p className="mt-3 text-3xl text-foreground">{reminderCounts.overdue}</p>
                  </div>
                </div>

                <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4 text-sm text-muted-foreground">
                  <p className="font-medium text-foreground">Automation Signal</p>
                  <p className="mt-2 leading-6">
                    {followupSummary.latestSignedAt
                      ? `This version was signed ${formatDateTime(followupSummary.latestSignedAt)}.`
                      : followupSummary.viewedUnsigned
                        ? "This version has been viewed remotely and is still unsigned."
                        : "No remote follow-up signal is active for this version right now."}
                  </p>
                </div>

                <div className="flex flex-wrap gap-3">
                  <Button type="button" size="lg" onClick={() => openReminderEditor()}>
                    <Plus className="size-4" />
                    Add Reminder
                  </Button>
                  <Button
                    type="button"
                    size="lg"
                    variant="outline"
                    onClick={() => void handleRunFollowupCheck()}
                    disabled={followupRunning}
                  >
                    {followupRunning ? <LoaderCircle className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
                    {followupRunning ? "Checking Follow-Ups" : "Run Follow-Up Check"}
                  </Button>
                </div>
              </div>
            </FormSection>

            <FormSection
              title="Reminder List"
              description="Use reminders for follow-up timing, expiration checks, and internal next steps."
            >
              <div className="space-y-4">
                {detail.reminders.length > 0 ? (
                  detail.reminders.map((reminder) => (
                    <div key={reminder.id} className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
                      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-medium text-foreground">{formatDate(reminder.dueDate)}</p>
                            {reminder.completed ? <Badge>Completed</Badge> : <Badge variant="outline">Open</Badge>}
                            {reminder.note.startsWith("Auto follow-up:") ? (
                              <Badge variant="secondary">Automation</Badge>
                            ) : null}
                            {!reminder.completed && reminder.dueDate < new Date().toISOString().slice(0, 10) ? (
                              <Badge variant="destructive">Overdue</Badge>
                            ) : null}
                          </div>
                          <p className="text-sm leading-6 text-muted-foreground">{reminder.note}</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => void reminderService.toggleCompleted(reminder.id, !reminder.completed)}
                          >
                            {reminder.completed ? "Reopen" : "Complete"}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => openReminderEditor(reminder.id)}
                          >
                            Edit
                          </Button>
                          <DeleteConfirmation
                            title="Delete this reminder?"
                            description="This follow-up will be removed from the proposal timeline."
                            triggerLabel="Delete"
                            onConfirm={async () => {
                              await reminderService.deleteReminder(reminder.id);
                              toast.success("Reminder deleted.");
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="space-y-4">
                    <EmptyState
                      icon={BellRing}
                      title="No reminders added"
                      description="Create the first follow-up reminder for this proposal."
                    />
                    <Button type="button" size="lg" onClick={() => openReminderEditor()}>
                      <Plus className="size-4" />
                      Add Reminder
                    </Button>
                  </div>
                )}
              </div>
            </FormSection>
          </div>
        ) : null}
      </fieldset>

      <StickyFormActions>
        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={() => {
            if (tabIndex > 0) {
              setActiveTab(workspaceTabs[tabIndex - 1].id);
            }
          }}
          disabled={tabIndex === 0}
        >
          Previous Tab
        </Button>
        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={() => {
            if (tabIndex < workspaceTabs.length - 1) {
              setActiveTab(workspaceTabs[tabIndex + 1].id);
            }
          }}
          disabled={tabIndex === workspaceTabs.length - 1}
        >
          Next Tab
        </Button>
        {isSignedVersion ? (
          <Button type="button" size="lg" variant="outline" onClick={handleDuplicateSignedVersion}>
            <Copy className="size-4" />
            Duplicate Signed Version to New Draft
          </Button>
        ) : (
          <Button type="button" size="lg" variant="outline" onClick={handleDuplicateVersion}>
            <Copy className="size-4" />
            Duplicate Version
          </Button>
        )}
        {!isLocked ? (
          <Button type="button" size="lg" variant="outline" onClick={handleLockVersion}>
            <Lock className="size-4" />
            Lock Version
          </Button>
        ) : null}
        {!isSignedVersion ? (
          <Button
            type="button"
            size="lg"
            variant="outline"
            onClick={() => void openSigningDialog()}
            disabled={form.formState.isDirty || !signatureReadiness.isReady || pdfAction !== null}
          >
            <PenLine className="size-4" />
            Sign On iPad
          </Button>
        ) : null}
        <Button
          type="button"
          size="lg"
          variant="outline"
          onClick={() => {
            if (form.formState.isDirty) {
              toast.error("Save current changes before changing status.");
              return;
            }

            setPendingStatus(detail.proposal.status);
            setLostReasonNote(detail.proposal.lostReasonNote);
            setStatusDialogOpen(true);
          }}
        >
          <FileCheck2 className="size-4" />
          Mark Status
        </Button>
        <Button type="button" size="lg" onClick={handleSaveDraft} disabled={isLocked}>
          <Save className="size-4" />
          Save Draft
        </Button>
      </StickyFormActions>

      <ActivityFeed
        items={detail.recentActivity}
        title="Proposal Timeline"
        emptyMessage="Proposal saves, versioning, reminders, and status changes will appear here."
      />

      <ProposalSigningDialog
        open={signingDialogOpen}
        onOpenChange={setSigningDialogOpen}
        proposalNumber={detail.proposal.proposalNumber}
        clientName={detail.client?.companyName ?? "Client"}
        versionNumber={activeVersion.versionNumber}
        proposalLengthType={activeVersion.proposalLengthType}
        pricingSnapshot={{
          monthlyTotal: pricingPreview.monthlyTotal,
          oneTimeTotal: pricingPreview.oneTimeTotal,
        }}
        approvalStatement={approvalStatement}
        signerNameDefault={signerNameDefault}
        signerEmailDefault={signerEmailDefault}
        isSubmitting={pdfAction === "sign"}
        onClearSignature={handleClearSignature}
        onSubmit={handleSubmitSignature}
      />

      <ProposalSendDialog
        open={sendDialogOpen}
        onOpenChange={setSendDialogOpen}
        intentLabel={sendActionLabel}
        proposal={detail.proposal}
        version={activeVersion}
        contacts={detail.contacts}
        clientName={detail.client?.companyName ?? sourceSnapshot.client?.companyName ?? "Client"}
        senderDisplayName={deliverySettings?.senderDisplayName || user?.name || "M-Tex Cleaning"}
        defaultDeliveryMode={defaultDeliveryMode}
        priorDeliveryCount={activeDeliveries.length}
        prefillValues={deliveryPrefill}
        getReadinessChecklist={(values) =>
          proposalDeliveryReadinessService.validate({
            isAuthenticated: Boolean(user?.authMode === "cloud"),
            proposal: detail.proposal,
            version: activeVersion,
            recipientEmail: values.recipientEmail,
            deliveryMode: values.deliveryMode,
            hasGeneratedPdf,
            hasUnsavedChanges: form.formState.isDirty,
            previewIsStale: previewIsStale || form.formState.isDirty,
            generatedPdfIsStale,
          }).checklist
        }
        isSubmitting={deliverySubmitting}
        onSubmit={(values) => void handleSendProposal(values)}
      />

      <ProposalOnboardingDialog
        open={onboardingDialogOpen}
        onOpenChange={setOnboardingDialogOpen}
        isSubmitting={onboardingSubmitting}
        defaultValues={onboardingDefaults}
        onSubmit={handleSaveOnboarding}
      />

      <Dialog open={statusDialogOpen} onOpenChange={setStatusDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Update Proposal Status</DialogTitle>
            <DialogDescription>
              Status is stored on the proposal record, not just the version, so the proposal history stays consistent.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-5">
            <div className="flex flex-wrap gap-2">
              {proposalStatuses.filter((status) => status !== "Signed").map((status) => (
                <Button
                  key={status}
                  type="button"
                  size="sm"
                  variant={pendingStatus === status ? "default" : "outline"}
                  onClick={() => setPendingStatus(status)}
                >
                  {status}
                </Button>
              ))}
            </div>

            {pendingStatus === "Sent" ? (
              <div className="space-y-3">
                <div className="rounded-[1.25rem] border border-border/70 bg-background/75 p-4">
                  <p className="font-medium text-foreground">Send Readiness</p>
                  <div className="mt-3 space-y-3">
                    {statusValidation.checklist.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between rounded-[1rem] border border-border/70 bg-white px-4 py-3"
                      >
                        <span className="text-sm text-foreground">{item.label}</span>
                        <Badge variant={item.satisfied ? "default" : "outline"}>
                          {item.satisfied ? "Ready" : "Needed"}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
                {!statusValidation.canTransition ? (
                  <div className="rounded-[1.25rem] border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                    Complete the required checklist before marking the proposal as sent.
                  </div>
                ) : null}
              </div>
            ) : null}

            {pendingStatus === "Lost" ? (
              <div>
                <Label htmlFor="lostReasonNote">Lost Reason Note</Label>
                <Textarea
                  id="lostReasonNote"
                  className="mt-2"
                  placeholder="Optional context about why the proposal was lost"
                  value={lostReasonNote}
                  onChange={(event) => setLostReasonNote(event.target.value)}
                />
              </div>
            ) : null}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setStatusDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => void handleChangeStatus()}
              disabled={pendingStatus === "Sent" && !statusValidation.canTransition}
            >
              Save Status
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={termsDialogOpen} onOpenChange={setTermsDialogOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingTermsTemplateId ? "Edit Terms Template" : "New Terms Template"}</DialogTitle>
            <DialogDescription>
              Templates stay reusable globally. The proposal version still keeps its own locked snapshot.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-5">
            <div>
              <Label>Template Type</Label>
              <Controller
                control={termsForm.control}
                name="type"
                render={({ field }) => (
                  <div className="mt-2">
                    <Select value={field.value} onValueChange={(value) => field.onChange(value as TermsTemplateType)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {termsTemplateTypes.map((type) => (
                          <SelectItem key={type} value={type}>
                            {type}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              />
            </div>
            <div>
              <Label htmlFor="terms-template-title">Title</Label>
              <Input id="terms-template-title" className="mt-2" {...termsForm.register("title")} />
              <FieldError message={termsForm.formState.errors.title?.message} />
            </div>
            <div>
              <Label htmlFor="terms-template-body">Body</Label>
              <Textarea
                id="terms-template-body"
                className="mt-2 min-h-64"
                {...termsForm.register("body")}
              />
              <FieldError message={termsForm.formState.errors.body?.message} />
            </div>
            <Controller
              control={termsForm.control}
              name="active"
              render={({ field }) => (
                <div className="flex items-center justify-between rounded-[1.25rem] border border-border/70 bg-background/75 px-4 py-4">
                  <div>
                    <p className="font-medium text-foreground">Active Template</p>
                    <p className="text-sm leading-6 text-muted-foreground">
                      Inactive templates stay preserved for older proposals but disappear from default selection.
                    </p>
                  </div>
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                </div>
              )}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setTermsDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={() => void handleSaveTermsTemplate()}>
              Save Template
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={reminderDialogOpen} onOpenChange={setReminderDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingReminderId ? "Edit Reminder" : "Add Reminder"}</DialogTitle>
            <DialogDescription>
              Reminders stay lightweight and tied directly to this proposal draft.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-5">
            <div>
              <Label htmlFor="reminder-dueDate">Due Date</Label>
              <Input
                id="reminder-dueDate"
                type="date"
                className="mt-2"
                {...reminderForm.register("dueDate")}
              />
              <FieldError message={reminderForm.formState.errors.dueDate?.message} />
            </div>
            <div>
              <Label htmlFor="reminder-note">Reminder Note</Label>
              <Textarea id="reminder-note" className="mt-2" {...reminderForm.register("note")} />
              <FieldError message={reminderForm.formState.errors.note?.message} />
            </div>
            <Controller
              control={reminderForm.control}
              name="completed"
              render={({ field }) => (
                <div className="flex items-center justify-between rounded-[1.25rem] border border-border/70 bg-background/75 px-4 py-4">
                  <div>
                    <p className="font-medium text-foreground">Completed</p>
                    <p className="text-sm leading-6 text-muted-foreground">
                      Mark completed if this follow-up is already handled.
                    </p>
                  </div>
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                </div>
              )}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setReminderDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={() => void handleSaveReminder()}>
              Save Reminder
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  );
}
