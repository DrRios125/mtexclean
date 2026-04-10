"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Building2,
  ClipboardList,
  DollarSign,
  FileCheck2,
  FileText,
  MapPinned,
  NotebookPen,
  Plus,
  Trash2,
  TriangleAlert,
  Users,
} from "lucide-react";
import { toast } from "sonner";

import { CollapsiblePanel } from "@/components/shared/collapsible-panel";
import { DeleteConfirmation } from "@/components/shared/delete-confirmation";
import { EmptyState } from "@/components/shared/empty-state";
import {
  FieldError,
  FormSection,
  StickyFormActions,
} from "@/components/shared/form-parts";
import { ListSkeleton } from "@/components/shared/list-skeleton";
import { PageIntro } from "@/components/shared/page-intro";
import { SegmentedControl } from "@/components/shared/segmented-control";
import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { useUnsavedChangesWarning } from "@/hooks/use-unsaved-changes-warning";
import { clientService } from "@/lib/services/client-service";
import { contactService } from "@/lib/services/contact-service";
import { locationService } from "@/lib/services/location-service";
import { manualQuoteService } from "@/lib/services/manual-quote-service";
import { pricingAssistantService } from "@/lib/services/pricing-assistant-service";
import { walkthroughReadinessService } from "@/lib/services/walkthrough-readiness-service";
import { walkthroughService } from "@/lib/services/walkthrough-service";
import type {
  PricingAssistantSnapshot,
  WalkthroughStatus,
} from "@/lib/types/entities";
import { formatDateTime } from "@/lib/utils/dates";
import {
  compactAddress,
  formatCurrency,
  formatPercent,
  formatPhone,
  formatSquareFootage,
} from "@/lib/utils/formatters";
import { cn } from "@/lib/utils";
import {
  createDefaultAddOn,
  createEmptyPricingAssistantSnapshot,
  defaultAddOnCatalog,
  defaultWalkthroughAreaTypes,
  walkthroughConditions,
  walkthroughFrequencyOptions,
} from "@/lib/utils/walkthroughs";
import {
  createEmptyWalkthroughFormValues,
  normalizePricingDraftFromForm,
  parseNumericInput,
  type WalkthroughAddOnFormValues,
  type WalkthroughAreaFormValues,
  type WalkthroughFormValues,
  walkthroughFormSchema,
} from "@/lib/validators/walkthrough-validators";

type WorkspaceTab = "client-info" | "location" | "walkthrough" | "pricing" | "review";

const workspaceTabs: Array<{ id: WorkspaceTab; label: string }> = [
  { id: "client-info", label: "Client Info" },
  { id: "location", label: "Location" },
  { id: "walkthrough", label: "Walkthrough" },
  { id: "pricing", label: "Pricing" },
  { id: "review", label: "Review" },
];

function toNumericDisplay(value: number | null) {
  return value === null ? "" : String(value);
}

function sortAreaForms(areas: WalkthroughAreaFormValues[]) {
  const order = new Map(defaultWalkthroughAreaTypes.map((type, index) => [type, index]));

  return [...areas].sort((left, right) => {
    const leftOrder = order.get(left.areaType) ?? 999;
    const rightOrder = order.get(right.areaType) ?? 999;

    if (leftOrder !== rightOrder) {
      return leftOrder - rightOrder;
    }

    return left.id.localeCompare(right.id);
  });
}

function toWalkthroughFormValues(
  detail?: Awaited<ReturnType<typeof walkthroughService.getWalkthroughDetail>> | null,
  initialClientId?: string,
  initialLocationId?: string,
): WalkthroughFormValues {
  if (!detail) {
    return {
      ...createEmptyWalkthroughFormValues(),
      clientId: initialClientId ?? "",
      locationId: initialLocationId ?? "",
    };
  }

  const pricingDraft = JSON.parse(detail.walkthrough.pricingDraftJson);
  const baseAreas = detail.areas.map((area) => ({
    id: area.id,
    areaType: area.areaType,
    count: toNumericDisplay(area.count),
    floorType: area.floorType,
    notes: area.notes,
  }));

  const ensuredAreas = defaultWalkthroughAreaTypes.flatMap((areaType) => {
    const matching = baseAreas.filter((area) => area.areaType === areaType);
    return matching.length > 0
      ? matching
      : [
          {
            id: `seed-area-${areaType}-${baseAreas.length}`,
            areaType,
            count: "",
            floorType: "",
            notes: "",
          },
        ];
  });

  return {
    id: detail.walkthrough.id,
    clientId: detail.walkthrough.clientId,
    locationId: detail.walkthrough.locationId,
    status: detail.walkthrough.status,
    proposalDraftId: detail.walkthrough.proposalDraftId,
    conditionOverall: detail.walkthrough.conditionOverall,
    buildingType: detail.walkthrough.buildingType,
    squareFootage: toNumericDisplay(detail.walkthrough.squareFootage),
    currentCleaningProvider: detail.walkthrough.currentCleaningProvider,
    referredBy: detail.walkthrough.referredBy,
    frequencyType: detail.walkthrough.frequencyType,
    frequencyCustom: detail.walkthrough.frequencyCustom,
    generalNotes: detail.walkthrough.generalNotes,
    internalNotes: detail.walkthrough.internalNotes,
    clientFacingNotes: detail.walkthrough.clientFacingNotes,
    pricingNotes: detail.walkthrough.pricingNotes,
    recurringMonthlyPrice: toNumericDisplay(pricingDraft.recurringMonthlyPrice),
    oneTimeDeepCleanPrice: toNumericDisplay(pricingDraft.oneTimeDeepCleanPrice),
    startupFee: toNumericDisplay(pricingDraft.startupFee),
    consumablesCharge: toNumericDisplay(pricingDraft.consumablesCharge),
    discountType: pricingDraft.discountType ?? "fixed",
    discountValue: toNumericDisplay(pricingDraft.discountValue),
    discountReason: pricingDraft.discountReason ?? "",
    taxEnabled: pricingDraft.taxEnabled ?? false,
    taxRate: toNumericDisplay(pricingDraft.taxRate),
    areas: sortAreaForms(ensuredAreas),
    addOns: (pricingDraft.addOns ?? []).map((addOn: WalkthroughAddOnFormValues) => ({
      ...addOn,
      amount: toNumericDisplay(addOn.amount as unknown as number | null),
      quantity: toNumericDisplay(addOn.quantity as unknown as number | null),
    })),
  };
}

function toAddOnFormValues(type?: string): WalkthroughAddOnFormValues {
  const addOn = createDefaultAddOn(type);

  return {
    ...addOn,
    amount: toNumericDisplay(addOn.amount),
    quantity: toNumericDisplay(addOn.quantity),
  };
}

function buildMutationInput(values: WalkthroughFormValues) {
  return {
    clientId: values.clientId,
    locationId: values.locationId,
    proposalDraftId: values.proposalDraftId,
    conditionOverall: values.conditionOverall,
    buildingType: values.buildingType,
    squareFootage: parseNumericInput(values.squareFootage),
    currentCleaningProvider: values.currentCleaningProvider,
    referredBy: values.referredBy,
    frequencyType: values.frequencyType,
    frequencyCustom: values.frequencyCustom,
    generalNotes: values.generalNotes,
    internalNotes: values.internalNotes,
    clientFacingNotes: values.clientFacingNotes,
    pricingNotes: values.pricingNotes,
    pricingDraft: normalizePricingDraftFromForm(values),
    areas: values.areas.map((area) => ({
      id: area.id,
      areaType: area.areaType,
      count: parseNumericInput(area.count),
      floorType: area.floorType,
      notes: area.notes,
    })),
  };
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
    <button
      type="button"
      className={cn(
        "min-h-14 rounded-[1.25rem] px-4 py-3 text-sm font-medium transition-all",
        active
          ? "bg-primary text-primary-foreground shadow-lg shadow-primary/20"
          : "bg-white text-muted-foreground hover:bg-muted/70 hover:text-foreground",
      )}
      onClick={onClick}
    >
      {label}
    </button>
  );
}

function SummaryTile({
  title,
  value,
  hint,
  icon: Icon,
}: {
  title: string;
  value: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
            {title}
          </p>
          <p className="mt-3 text-lg text-foreground">{value}</p>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{hint}</p>
        </div>
        <div className="flex size-11 items-center justify-center rounded-2xl bg-secondary/55 text-secondary-foreground">
          <Icon className="size-5" />
        </div>
      </div>
    </div>
  );
}

export function WalkthroughWorkspaceScreen({
  walkthroughId,
  initialClientId,
  initialLocationId,
}: {
  walkthroughId?: string;
  initialClientId?: string;
  initialLocationId?: string;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("client-info");
  const [assistantSnapshot, setAssistantSnapshot] = useState<PricingAssistantSnapshot>(
    createEmptyPricingAssistantSnapshot(),
  );
  const detail = useLiveQuery(
    () =>
      walkthroughId
        ? walkthroughService.getWalkthroughDetail(walkthroughId)
        : Promise.resolve(null),
    [walkthroughId],
  );
  const clients = useLiveQuery(() => clientService.listClients(), []);
  const locations = useLiveQuery(() => locationService.listLocations(), []);
  const form = useForm<WalkthroughFormValues>({
    resolver: zodResolver(walkthroughFormSchema),
    defaultValues: createEmptyWalkthroughFormValues(),
  });
  const areasFieldArray = useFieldArray({ control: form.control, name: "areas" });
  const addOnsFieldArray = useFieldArray({ control: form.control, name: "addOns" });
  const formValues = useWatch({
    control: form.control,
    defaultValue: createEmptyWalkthroughFormValues(),
  }) as WalkthroughFormValues;
  const selectedClientId = formValues.clientId;
  const selectedLocationId = formValues.locationId;
  const clientContacts = useLiveQuery(
    () =>
      selectedClientId
        ? contactService.listContactsByClient(selectedClientId)
        : Promise.resolve([]),
    [selectedClientId],
  );

  useUnsavedChangesWarning(form.formState.isDirty);

  useEffect(() => {
    if (detail) {
      form.reset(toWalkthroughFormValues(detail, initialClientId, initialLocationId));
      return;
    }

    if (!walkthroughId && detail === null) {
      form.reset(
        toWalkthroughFormValues(null, initialClientId, initialLocationId),
      );
    }
  }, [detail, form, initialClientId, initialLocationId, walkthroughId]);

  const selectedClient = useMemo(() => {
    return clients?.find((client) => client.id === selectedClientId) ?? null;
  }, [clients, selectedClientId]);

  const clientLocations = useMemo(() => {
    return (locations ?? []).filter((location) => location.clientId === selectedClientId);
  }, [locations, selectedClientId]);

  const selectedLocation = useMemo(() => {
    return clientLocations.find((location) => location.id === selectedLocationId) ?? null;
  }, [clientLocations, selectedLocationId]);

  useEffect(() => {
    if (walkthroughId) {
      return;
    }

    if (selectedClient) {
      if (!form.getValues("currentCleaningProvider")) {
        form.setValue(
          "currentCleaningProvider",
          selectedClient.currentCleaningProvider,
          { shouldDirty: false },
        );
      }

      if (!form.getValues("referredBy")) {
        form.setValue("referredBy", selectedClient.referredBy, {
          shouldDirty: false,
        });
      }
    }
  }, [form, selectedClient, walkthroughId]);

  useEffect(() => {
    if (!selectedClientId) {
      return;
    }

    const locationId = form.getValues("locationId");

    if (
      locationId &&
      !clientLocations.some((location) => location.id === locationId)
    ) {
      form.setValue("locationId", "");
    }

    if (!walkthroughId && !locationId && clientLocations.length === 1) {
      form.setValue("locationId", clientLocations[0].id, { shouldDirty: true });
    }
  }, [clientLocations, form, selectedClientId, walkthroughId]);

  useEffect(() => {
    if (walkthroughId) {
      return;
    }

    if (selectedLocation) {
      if (!form.getValues("buildingType")) {
        form.setValue("buildingType", selectedLocation.buildingType, {
          shouldDirty: false,
        });
      }

      if (!form.getValues("squareFootage")) {
        form.setValue(
          "squareFootage",
          toNumericDisplay(selectedLocation.squareFootage),
          { shouldDirty: false },
        );
      }
    }
  }, [form, selectedLocation, walkthroughId]);

  const normalizedInput = useMemo(() => buildMutationInput(formValues), [formValues]);

  useEffect(() => {
    let cancelled = false;

    void pricingAssistantService
      .buildAssistantSnapshot({
        buildingType: normalizedInput.buildingType,
        squareFootage: normalizedInput.squareFootage,
        conditionOverall: normalizedInput.conditionOverall,
        frequencyType: normalizedInput.frequencyType,
        pricingNotes: normalizedInput.pricingNotes,
        generalNotes: normalizedInput.generalNotes,
        internalNotes: normalizedInput.internalNotes,
        clientFacingNotes: normalizedInput.clientFacingNotes,
        areas: normalizedInput.areas.map((area, index) => ({
          id: area.id ?? `assistant-area-${index}`,
          walkthroughId: walkthroughId ?? "pending",
          areaType: area.areaType,
          count: area.count,
          floorType: area.floorType,
          notes: area.notes,
          createdAt: "",
          updatedAt: "",
        })),
      })
      .then((result) => {
        if (!cancelled) {
          setAssistantSnapshot(result);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [normalizedInput, walkthroughId]);
  const pricingSummary = manualQuoteService.buildSummary(
    normalizedInput.pricingDraft,
    assistantSnapshot,
  );
  const readiness = walkthroughReadinessService.evaluate({
    clientId: normalizedInput.clientId,
    locationId: normalizedInput.locationId,
    conditionOverall: normalizedInput.conditionOverall,
    frequencyType: normalizedInput.frequencyType,
    frequencyCustom: normalizedInput.frequencyCustom,
    generalNotes: normalizedInput.generalNotes,
    areas: normalizedInput.areas.map((area, index) => ({
      id: area.id ?? `area-${index}`,
      walkthroughId: walkthroughId ?? "pending",
      areaType: area.areaType,
      count: area.count,
      floorType: area.floorType,
      notes: area.notes,
      createdAt: "",
      updatedAt: "",
    })),
    pricingDraft: normalizedInput.pricingDraft,
  });

  if (!clients || !locations || (walkthroughId && detail === undefined) || !clientContacts) {
    return <ListSkeleton count={4} />;
  }

  if (walkthroughId && !detail) {
    return (
      <EmptyState
        icon={ClipboardList}
        title="Walkthrough not found"
        description="The requested walkthrough is not available in local storage."
        actionHref="/walkthroughs"
        actionLabel="Back to Walkthroughs"
      />
    );
  }

  const headerStatus = (formValues.status || detail?.walkthrough.status || "Draft") as WalkthroughStatus;
  const activeTabIndex = workspaceTabs.findIndex((tab) => tab.id === activeTab);
  const linkedProposalId = formValues.proposalDraftId || detail?.walkthrough.proposalDraftId || "";
  const proposalActionHref = walkthroughId
    ? linkedProposalId
      ? `/proposals/${linkedProposalId}`
      : `/proposals/new?walkthroughId=${walkthroughId}`
    : "";

  const handleSaveDraft = form.handleSubmit(async (values) => {
    try {
      const result = await walkthroughService.saveDraft(
        buildMutationInput(values),
        walkthroughId,
      );
      toast.success("Walkthrough draft saved locally.");

      if (!walkthroughId) {
        router.replace(`/walkthroughs/${result.walkthrough.id}`);
        return;
      }

      form.reset({
        ...values,
        status: "Draft",
      });
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to save the walkthrough draft.",
      );
    }
  });

  const handleMarkReady = form.handleSubmit(async (values) => {
    try {
      const result = await walkthroughService.markReadyForProposal(
        buildMutationInput(values),
        walkthroughId,
      );
      toast.success("Walkthrough marked ready for proposal.");

      if (!walkthroughId) {
        router.replace(`/walkthroughs/${result.walkthrough.id}`);
        return;
      }

      form.reset({
        ...values,
        status: "Ready for Proposal",
      });
      setActiveTab("review");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to mark the walkthrough ready.",
      );
      setActiveTab("review");
    }
  });

  return (
    <form className="space-y-6" onSubmit={(event) => event.preventDefault()}>
      <PageIntro
        eyebrow="Walkthrough Workspace"
        title={
          walkthroughId
            ? detail?.client?.companyName ?? "Walkthrough"
            : "Start New Walkthrough"
        }
        description={
          walkthroughId
            ? "Capture field observations, build guided pricing, and prepare the handoff into proposal drafting."
            : "Select the client and site, then work through the inspection and quote-building tabs without losing draft data."
        }
        actions={
          walkthroughId ? (
            <>
              <Button asChild size="lg" variant="outline">
                <Link href={proposalActionHref}>
                  {linkedProposalId ? "Open Proposal" : "Create Proposal"}
                </Link>
              </Button>
              <DeleteConfirmation
                title="Delete this walkthrough?"
                description="The walkthrough, area entries, and draft pricing data will be removed from local storage."
                onConfirm={async () => {
                  await walkthroughService.deleteWalkthrough(walkthroughId);
                  toast.success("Walkthrough deleted.");
                  router.replace("/walkthroughs");
                }}
                triggerLabel="Delete"
              />
            </>
          ) : (
            <Button asChild size="lg" variant="outline">
              <Link href="/walkthroughs">Back to Walkthroughs</Link>
            </Button>
          )
        }
      />

      <div className="sticky top-[5.4rem] z-20 rounded-[1.75rem] border border-white/80 bg-white/94 p-3 shadow-[0_24px_60px_-36px_rgba(15,42,51,0.45)] backdrop-blur-xl">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <StatusBadge status={headerStatus} />
              {form.formState.isDirty ? (
                <Badge variant="outline">Unsaved Changes</Badge>
              ) : (
                <Badge variant="secondary">Saved Locally</Badge>
              )}
              {readiness.isReady ? (
                <Badge>Ready Checklist Complete</Badge>
              ) : (
                <Badge variant="outline">
                  {readiness.checklist.filter((item) => item.satisfied).length}/
                  {readiness.checklist.length} Ready
                </Badge>
              )}
            </div>
            {detail?.walkthrough ? (
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                Last saved {formatDateTime(detail.walkthrough.updatedAt)}
              </p>
            ) : null}
          </div>

          <div className="grid gap-2 md:grid-cols-5">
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
      </div>

      {activeTab === "client-info" ? (
        <div className="space-y-6">
          <FormSection
            title="Client Selection"
            description="Each walkthrough must be tied to one client and one location."
          >
            <div className="grid gap-5 lg:grid-cols-2">
              <div>
                <Label>Client</Label>
                <Controller
                  control={form.control}
                  name="clientId"
                  render={({ field }) => (
                    <div className="mt-2">
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger>
                          <SelectValue placeholder="Choose a client" />
                        </SelectTrigger>
                        <SelectContent>
                          {clients.map((client) => (
                            <SelectItem key={client.id} value={client.id}>
                              {client.companyName}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                />
                <FieldError message={form.formState.errors.clientId?.message} />
              </div>
              <div className="rounded-[1.5rem] border border-dashed border-border/80 bg-background/70 p-4">
                <p className="text-sm leading-6 text-muted-foreground">
                  Choose the account first. The location tab will filter
                  available sites automatically and copy baseline data into the
                  walkthrough.
                </p>
              </div>
            </div>
          </FormSection>

          <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
            <FormSection
              title="Client Context"
              description="The stored client profile is visible here, but the walkthrough can keep its own copied notes for field reality."
            >
              {selectedClient ? (
                <div className="space-y-4">
                  <SummaryTile
                    title="Company"
                    value={selectedClient.companyName}
                    hint="Linked account"
                    icon={Building2}
                  />
                  <div className="grid gap-4 md:grid-cols-2">
                    <SummaryTile
                      title="Current Provider"
                      value={selectedClient.currentCleaningProvider || "Not recorded"}
                      hint="Stored on the client record"
                      icon={NotebookPen}
                    />
                    <SummaryTile
                      title="Referred By"
                      value={selectedClient.referredBy || "Not recorded"}
                      hint="Stored on the client record"
                      icon={Users}
                    />
                  </div>
                  <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
                      Account Notes
                    </p>
                    <p className="mt-3 text-sm leading-7 text-muted-foreground">
                      {selectedClient.notes || "No account notes recorded."}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-sm leading-6 text-muted-foreground">
                  Select a client to load stored account context.
                </p>
              )}
            </FormSection>

            <FormSection
              title="Walkthrough-Level Overrides"
              description="These copied values can be adjusted for what is actually true during the site visit."
            >
              <div className="space-y-5">
                <div>
                  <Label htmlFor="currentCleaningProvider">Current Cleaning Provider</Label>
                  <Input
                    id="currentCleaningProvider"
                    className="mt-2"
                    {...form.register("currentCleaningProvider")}
                  />
                </div>
                <div>
                  <Label htmlFor="referredBy">Referred By</Label>
                  <Input
                    id="referredBy"
                    className="mt-2"
                    {...form.register("referredBy")}
                  />
                </div>
                <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
                    Primary Contacts
                  </p>
                  <div className="mt-3 space-y-3">
                    {clientContacts.length > 0 ? (
                      clientContacts.map((contact) => (
                        <div
                          key={contact.id}
                          className="rounded-[1.25rem] border border-border/70 bg-white p-3"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-medium text-foreground">{contact.name}</p>
                            {contact.isPrimary ? <Badge>Primary</Badge> : null}
                          </div>
                          <p className="mt-1 text-sm text-muted-foreground">
                            {contact.title || "Title not recorded"}
                          </p>
                          <div className="mt-2 flex flex-wrap gap-3 text-sm text-muted-foreground">
                            <span>{contact.phone ? formatPhone(contact.phone) : "Phone not recorded"}</span>
                            <span>{contact.email || "Email not recorded"}</span>
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm leading-6 text-muted-foreground">
                        No contacts linked to this client yet.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </FormSection>
          </div>
        </div>
      ) : null}
      {activeTab === "location" ? (
        <div className="space-y-6">
          <FormSection
            title="Location Selection"
            description="Stored location data appears here, but the walkthrough can override building type and square footage if the field reality differs."
          >
            <div className="grid gap-5 lg:grid-cols-2">
              <div>
                <Label>Location</Label>
                <Controller
                  control={form.control}
                  name="locationId"
                  render={({ field }) => (
                    <div className="mt-2">
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger>
                          <SelectValue placeholder="Choose a location" />
                        </SelectTrigger>
                        <SelectContent>
                          {clientLocations.map((location) => (
                            <SelectItem key={location.id} value={location.id}>
                              {compactAddress(location.serviceAddress)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                />
                <FieldError message={form.formState.errors.locationId?.message} />
              </div>
              <div className="rounded-[1.5rem] border border-dashed border-border/80 bg-background/70 p-4">
                <p className="text-sm leading-6 text-muted-foreground">
                  Location choices are filtered to the selected client so the
                  walkthrough stays tied to one company and one service site.
                </p>
              </div>
            </div>
          </FormSection>

          <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
            <FormSection
              title="Stored Location Details"
              description="Reference the saved site record while capturing what the crew actually sees during the walkthrough."
            >
              {selectedLocation ? (
                <div className="space-y-4">
                  <SummaryTile
                    title="Service Address"
                    value={compactAddress(selectedLocation.serviceAddress)}
                    hint="Linked service site"
                    icon={MapPinned}
                  />
                  <SummaryTile
                    title="Billing Address"
                    value={compactAddress(selectedLocation.billingAddress)}
                    hint="Stored billing record"
                    icon={NotebookPen}
                  />
                  <div className="grid gap-4 md:grid-cols-2">
                    <SummaryTile
                      title="Building Type"
                      value={selectedLocation.buildingType || "Not recorded"}
                      hint="Stored location value"
                      icon={Building2}
                    />
                    <SummaryTile
                      title="Square Footage"
                      value={formatSquareFootage(selectedLocation.squareFootage)}
                      hint="Stored location value"
                      icon={ClipboardList}
                    />
                  </div>
                  <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
                      Location Notes
                    </p>
                    <p className="mt-3 text-sm leading-7 text-muted-foreground">
                      {selectedLocation.notes || "No location notes recorded."}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-sm leading-6 text-muted-foreground">
                  Select a location to show the stored site details.
                </p>
              )}
            </FormSection>

            <FormSection
              title="Walkthrough-Level Site Overrides"
              description="Use these values when the stored record needs an on-site correction for pricing and proposal prep."
            >
              <div className="space-y-5">
                <div>
                  <Label htmlFor="buildingType">Building Type</Label>
                  <Input
                    id="buildingType"
                    className="mt-2"
                    {...form.register("buildingType")}
                  />
                </div>
                <div>
                  <Label htmlFor="squareFootage">Square Footage</Label>
                  <Input
                    id="squareFootage"
                    type="number"
                    className="mt-2"
                    {...form.register("squareFootage")}
                  />
                </div>
              </div>
            </FormSection>
          </div>
        </div>
      ) : null}
      {activeTab === "walkthrough" ? (
        <div className="space-y-6">
          <FormSection
            title="Condition and Frequency"
            description="Keep this part fast while walking. Large segmented controls make it easy to capture the site condition and cleaning cadence."
          >
            <div className="space-y-6">
              <div>
                <Label>Overall Condition</Label>
                <div className="mt-3">
                  <SegmentedControl
                    value={formValues.conditionOverall}
                    onChange={(value) =>
                      form.setValue(
                        "conditionOverall",
                        value as WalkthroughFormValues["conditionOverall"],
                        { shouldDirty: true },
                      )
                    }
                    options={walkthroughConditions.map((condition) => ({
                      value: condition,
                      label: condition,
                    }))}
                    className="xl:grid-cols-3"
                  />
                </div>
              </div>

              <div>
                <Label>Frequency</Label>
                <div className="mt-3">
                  <SegmentedControl
                    value={formValues.frequencyType}
                    onChange={(value) =>
                      form.setValue(
                        "frequencyType",
                        value as WalkthroughFormValues["frequencyType"],
                        { shouldDirty: true },
                      )
                    }
                    options={walkthroughFrequencyOptions.map((frequency) => ({
                      value: frequency,
                      label: frequency,
                    }))}
                    className="xl:grid-cols-3"
                  />
                </div>
                {formValues.frequencyType === "Custom" ? (
                  <div className="mt-4">
                    <Label htmlFor="frequencyCustom">Custom Frequency</Label>
                    <Input
                      id="frequencyCustom"
                      className="mt-2"
                      placeholder="Example: 4 nights per week plus Saturday touch-up"
                      {...form.register("frequencyCustom")}
                    />
                  </div>
                ) : null}
              </div>
            </div>
          </FormSection>

          <FormSection
            title="Area Capture"
            description="Each core area type starts with one card by default. Add more rows for Other as needed without turning the walkthrough into a spreadsheet."
          >
            <div className="space-y-4">
              {areasFieldArray.fields.map((field, index) => {
                const areaType = formValues.areas[index]?.areaType ?? field.areaType;
                const isOther = areaType === "Other";
                const duplicateOtherCount = formValues.areas.filter(
                  (area) => area.areaType === "Other",
                ).length;

                return (
                  <div
                    key={field.id}
                    className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <Badge variant={isOther ? "outline" : "secondary"}>
                          {areaType}
                        </Badge>
                        <p className="text-sm text-muted-foreground">
                          Area card {index + 1}
                        </p>
                      </div>
                      {isOther && duplicateOtherCount > 1 ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => areasFieldArray.remove(index)}
                        >
                          <Trash2 className="size-4" />
                          Remove
                        </Button>
                      ) : null}
                    </div>

                    <div className="mt-4 grid gap-4 md:grid-cols-3">
                      <div>
                        <Label htmlFor={`area-count-${field.id}`}>Count</Label>
                        <Input
                          id={`area-count-${field.id}`}
                          type="number"
                          className="mt-2"
                          {...form.register(`areas.${index}.count`)}
                        />
                      </div>
                      <div className="md:col-span-2">
                        <Label htmlFor={`area-floor-${field.id}`}>Floor Type</Label>
                        <Input
                          id={`area-floor-${field.id}`}
                          className="mt-2"
                          placeholder="VCT, sealed concrete, carpet, tile, rubber"
                          {...form.register(`areas.${index}.floorType`)}
                        />
                      </div>
                      <div className="md:col-span-3">
                        <Label htmlFor={`area-notes-${field.id}`}>Notes</Label>
                        <Textarea
                          id={`area-notes-${field.id}`}
                          className="mt-2"
                          placeholder="Example: 2 require heavy attention near loading area."
                          {...form.register(`areas.${index}.notes`)}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}

              <Button
                type="button"
                size="lg"
                variant="outline"
                onClick={() => {
                  areasFieldArray.append({
                    id: `seed-area-Other-${areasFieldArray.fields.length}`,
                    areaType: "Other",
                    count: "",
                    floorType: "",
                    notes: "",
                  });
                }}
              >
                <Plus className="size-4" />
                Add Other Area
              </Button>
            </div>
          </FormSection>

          <div className="grid gap-6 xl:grid-cols-3">
            <FormSection
              title="General Notes"
              description="Broad walkthrough observations."
            >
              <Textarea
                className="min-h-52"
                {...form.register("generalNotes")}
                placeholder="Overall site impressions, scope concerns, access notes, or things to confirm later."
              />
            </FormSection>
            <FormSection
              title="Internal Notes"
              description="Never shown to the client."
            >
              <Textarea
                className="min-h-52"
                {...form.register("internalNotes")}
                placeholder="Crew planning notes, risk flags, labor concerns, or negotiation posture."
              />
            </FormSection>
            <FormSection
              title="Client-Facing Notes"
              description="Can be reused later in proposal language."
            >
              <Textarea
                className="min-h-52"
                {...form.register("clientFacingNotes")}
                placeholder="Key observations phrased cleanly for the client-facing proposal narrative."
              />
            </FormSection>
          </div>
        </div>
      ) : null}
      {activeTab === "pricing" ? (
        <div className="space-y-6">
          <CollapsiblePanel
            title="Pricing Assistant"
            description="Internal guidance only. This panel suggests a range and margin context, but it never locks the final quote."
            defaultOpen
          >
            <div className="grid gap-4 xl:grid-cols-[1.05fr_0.95fr]">
              <div className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <SummaryTile
                    title="Estimated Labor"
                    value={
                      assistantSnapshot.estimatedLaborHours !== null
                        ? `${assistantSnapshot.estimatedLaborHours.toFixed(1)} hrs`
                        : "Not calculated"
                    }
                    hint="Guidance based on templates and walkthrough inputs."
                    icon={ClipboardList}
                  />
                  <SummaryTile
                    title="Target Margin"
                    value={formatPercent(assistantSnapshot.targetMargin)}
                    hint="Advisory target only."
                    icon={DollarSign}
                  />
                </div>
                <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
                    Recommended Range
                  </p>
                  <p className="mt-3 font-heading text-4xl text-foreground">
                    {assistantSnapshot.recommendedRangeMin !== null &&
                    assistantSnapshot.recommendedRangeMax !== null
                      ? `${formatCurrency(assistantSnapshot.recommendedRangeMin)} - ${formatCurrency(assistantSnapshot.recommendedRangeMax)}`
                      : "Still gathering guidance"}
                  </p>
                  <p className="mt-3 text-sm leading-6 text-muted-foreground">
                    Use this as an internal lane, not an automatic calculator.
                  </p>
                </div>
                <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
                    Specialty Conditions
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {assistantSnapshot.specialtyConditions.length > 0 ? (
                      assistantSnapshot.specialtyConditions.map((condition) => (
                        <Badge key={condition} variant="outline">
                          {condition}
                        </Badge>
                      ))
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        No specialty conditions inferred yet.
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
                    Matched Template Suggestions
                  </p>
                  <div className="mt-3 space-y-3">
                    {assistantSnapshot.matchedTemplateSummaries.length > 0 ? (
                      assistantSnapshot.matchedTemplateSummaries.map((summary) => (
                        <div
                          key={summary}
                          className="rounded-[1.25rem] border border-border/70 bg-white p-3 text-sm text-foreground"
                        >
                          {summary}
                        </div>
                      ))
                    ) : (
                      <p className="text-sm leading-6 text-muted-foreground">
                        No active template matched directly. The assistant is falling back to condition, frequency, and square footage guidance.
                      </p>
                    )}
                  </div>
                </div>
                <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
                    Guidance Notes
                  </p>
                  <div className="mt-3 space-y-2">
                    {assistantSnapshot.suggestionNotes.length > 0 ? (
                      assistantSnapshot.suggestionNotes.map((note) => (
                        <p key={note} className="text-sm leading-6 text-muted-foreground">
                          {note}
                        </p>
                      ))
                    ) : (
                      <p className="text-sm leading-6 text-muted-foreground">
                        Assistant notes will appear as the walkthrough data fills in.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </CollapsiblePanel>

          <FormSection
            title="Manual Pricing Builder"
            description="The quote remains manual. This builder captures the internal breakdown while keeping the client-facing total simple."
          >
            <div className="grid gap-5 xl:grid-cols-2">
              <div className="space-y-5">
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <Label htmlFor="recurringMonthlyPrice">Recurring Monthly Price</Label>
                    <Input id="recurringMonthlyPrice" type="number" className="mt-2" {...form.register("recurringMonthlyPrice")} />
                  </div>
                  <div>
                    <Label htmlFor="oneTimeDeepCleanPrice">One-Time Deep Clean Price</Label>
                    <Input id="oneTimeDeepCleanPrice" type="number" className="mt-2" {...form.register("oneTimeDeepCleanPrice")} />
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
                  <Input id="discountReason" className="mt-2" placeholder="Optional note for internal context" {...form.register("discountReason")} />
                </div>

                <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="font-medium text-foreground">Tax</p>
                      <p className="text-sm leading-6 text-muted-foreground">
                        Optional and kept separate from the manual quote inputs.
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

                <div>
                  <Label htmlFor="pricingNotes">Pricing Notes</Label>
                  <Textarea
                    id="pricingNotes"
                    className="mt-2"
                    placeholder="Internal pricing logic, negotiation notes, margin concerns, or package strategy."
                    {...form.register("pricingNotes")}
                  />
                </div>
              </div>

              <div className="space-y-5">
                <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-medium text-foreground">Add-Ons</p>
                      <p className="text-sm leading-6 text-muted-foreground">
                        Structure optional services for later proposal reuse.
                      </p>
                    </div>
                    <Button type="button" size="sm" variant="outline" onClick={() => addOnsFieldArray.append(toAddOnFormValues())}>
                      <Plus className="size-4" />
                      Add Custom
                    </Button>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {defaultAddOnCatalog.map((label) => (
                      <Button key={label} type="button" size="sm" variant="outline" onClick={() => addOnsFieldArray.append(toAddOnFormValues(label))}>
                        {label}
                      </Button>
                    ))}
                  </div>
                  <div className="mt-4 space-y-4">
                    {addOnsFieldArray.fields.length > 0 ? (
                      addOnsFieldArray.fields.map((field, index) => (
                        <div
                          key={field.id}
                          className="rounded-[1.25rem] border border-border/70 bg-white p-4"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <p className="font-medium text-foreground">
                              Add-On {index + 1}
                            </p>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => addOnsFieldArray.remove(index)}
                            >
                              <Trash2 className="size-4" />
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
                              <Input id={`addon-label-${field.id}`} className="mt-2" {...form.register(`addOns.${index}.label`)} />
                            </div>
                            <div className="md:col-span-2">
                              <Label htmlFor={`addon-description-${field.id}`}>Description</Label>
                              <Textarea id={`addon-description-${field.id}`} className="mt-2" {...form.register(`addOns.${index}.description`)} />
                            </div>
                            <div>
                              <Label htmlFor={`addon-amount-${field.id}`}>Amount</Label>
                              <Input id={`addon-amount-${field.id}`} type="number" className="mt-2" {...form.register(`addOns.${index}.amount`)} />
                            </div>
                            <div className="grid gap-4 md:grid-cols-2">
                              <div>
                                <Label htmlFor={`addon-quantity-${field.id}`}>Quantity</Label>
                                <Input id={`addon-quantity-${field.id}`} type="number" className="mt-2" {...form.register(`addOns.${index}.quantity`)} />
                              </div>
                              <div>
                                <Label htmlFor={`addon-unit-${field.id}`}>Unit</Label>
                                <Input id={`addon-unit-${field.id}`} className="mt-2" {...form.register(`addOns.${index}.unit`)} />
                              </div>
                            </div>
                            <div className="md:col-span-2">
                              <Controller
                                control={form.control}
                                name={`addOns.${index}.includeInClientView`}
                                render={({ field }) => (
                                  <div className="flex items-center justify-between rounded-[1.25rem] border border-border/70 bg-background/75 px-4 py-4">
                                    <div>
                                      <p className="font-medium text-foreground">
                                        Include In Client View
                                      </p>
                                      <p className="text-sm leading-6 text-muted-foreground">
                                        Toggle off if the line item is internal-only.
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
                      <p className="text-sm leading-6 text-muted-foreground">
                        No add-ons added yet.
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <Card className="border-white/80 bg-white">
                    <CardHeader className="border-b border-border/60">
                      <CardTitle>Client-Facing Total Preview</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3 px-5 py-5">
                      <p className="font-heading text-4xl text-foreground">
                        {formatCurrency(pricingSummary.grandTotal)}
                      </p>
                      <p className="text-sm leading-6 text-muted-foreground">
                        Clean preview of the current quote draft after discount and tax.
                      </p>
                      <div className="space-y-2 text-sm text-muted-foreground">
                        <p>Recurring: {formatCurrency(pricingSummary.recurringBase)}</p>
                        <p>One-time: {formatCurrency(pricingSummary.oneTimeBase)}</p>
                        <p>Startup fee: {formatCurrency(pricingSummary.startupFee)}</p>
                      </div>
                    </CardContent>
                  </Card>
                  <Card className="border-white/80 bg-white">
                    <CardHeader className="border-b border-border/60">
                      <CardTitle>Internal Breakdown Preview</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3 px-5 py-5">
                      <div className="space-y-2 text-sm text-muted-foreground">
                        <p>Subtotal: {formatCurrency(pricingSummary.subtotal)}</p>
                        <p>Discount: {formatCurrency(pricingSummary.discountAmount)}</p>
                        <p>Tax: {formatCurrency(pricingSummary.taxAmount)}</p>
                        <p>Add-ons total: {formatCurrency(pricingSummary.addOnTotal)}</p>
                      </div>
                      {pricingSummary.marginWarning ? (
                        <div className="rounded-[1.25rem] border border-destructive/30 bg-destructive/8 p-3 text-sm text-destructive">
                          <div className="flex items-start gap-2">
                            <TriangleAlert className="mt-0.5 size-4" />
                            <p>The current manual quote is likely below the target margin guidance.</p>
                          </div>
                        </div>
                      ) : null}
                      <p className="text-sm text-muted-foreground">
                        Likely margin: {formatPercent(pricingSummary.likelyMarginPercent)}
                      </p>
                    </CardContent>
                  </Card>
                </div>
              </div>
            </div>
          </FormSection>
        </div>
      ) : null}
      {activeTab === "review" ? (
        <div className="space-y-6">
          <FormSection
            title="Walkthrough Review"
            description="This is the final internal check before the walkthrough moves into proposal prep."
          >
            <div className="grid gap-4 xl:grid-cols-3">
              <SummaryTile
                title="Client"
                value={selectedClient?.companyName ?? "Not selected"}
                hint="Linked account"
                icon={Building2}
              />
              <SummaryTile
                title="Location"
                value={
                  selectedLocation
                    ? compactAddress(selectedLocation.serviceAddress)
                    : "Not selected"
                }
                hint="Linked site"
                icon={MapPinned}
              />
              <SummaryTile
                title="Status"
                value={headerStatus}
                hint="Current walkthrough state"
                icon={FileCheck2}
              />
            </div>

            <div className="mt-6 grid gap-6 xl:grid-cols-2">
              <div className="space-y-4">
                <Card className="border-white/80 bg-white">
                  <CardHeader className="border-b border-border/60">
                    <CardTitle>Walkthrough Summary</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 px-5 py-5 text-sm text-muted-foreground">
                    <p>Condition: {formValues.conditionOverall || "Not set"}</p>
                    <p>
                      Frequency:{" "}
                      {formValues.frequencyType
                        ? formValues.frequencyType === "Custom"
                          ? formValues.frequencyCustom || "Custom not defined"
                          : formValues.frequencyType
                        : "Not set"}
                    </p>
                    <p>Area rows: {formValues.areas.length}</p>
                    <p>General notes: {formValues.generalNotes || "None"}</p>
                    <p>Client-facing notes: {formValues.clientFacingNotes || "None"}</p>
                  </CardContent>
                </Card>

                <Card className="border-white/80 bg-white">
                  <CardHeader className="border-b border-border/60">
                    <CardTitle>Pricing Summary</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 px-5 py-5 text-sm text-muted-foreground">
                    <p>Recurring: {formatCurrency(pricingSummary.recurringBase)}</p>
                    <p>One-time: {formatCurrency(pricingSummary.oneTimeBase)}</p>
                    <p>Startup fee: {formatCurrency(pricingSummary.startupFee)}</p>
                    <p>Consumables: {formatCurrency(pricingSummary.consumablesCharge)}</p>
                    <p>Grand total preview: {formatCurrency(pricingSummary.grandTotal)}</p>
                    <p>
                      Recommended range:{" "}
                      {assistantSnapshot.recommendedRangeMin !== null &&
                      assistantSnapshot.recommendedRangeMax !== null
                        ? `${formatCurrency(assistantSnapshot.recommendedRangeMin)} - ${formatCurrency(assistantSnapshot.recommendedRangeMax)}`
                        : "Not available"}
                    </p>
                  </CardContent>
                </Card>
              </div>

              <Card className="border-white/80 bg-white">
                <CardHeader className="border-b border-border/60">
                  <CardTitle>Readiness Checklist</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 px-5 py-5">
                  {readiness.checklist.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between rounded-[1.25rem] border border-border/70 bg-background/75 px-4 py-3"
                    >
                      <span className="text-sm text-foreground">{item.label}</span>
                      <Badge variant={item.satisfied ? "default" : "outline"}>
                        {item.satisfied ? "Complete" : "Needed"}
                      </Badge>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>

            {walkthroughId ? (
              <Card className="border-white/80 bg-white">
                <CardHeader className="border-b border-border/60">
                  <CardTitle>Proposal Handoff</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 px-5 py-5">
                  <p className="text-sm leading-6 text-muted-foreground">
                    Move this walkthrough into Phase 3 proposal drafting when the inspection and pricing notes are ready.
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <Button asChild size="lg">
                      <Link href={proposalActionHref}>
                        <FileText className="size-4" />
                        {linkedProposalId ? "Open Proposal" : "Create Proposal"}
                      </Link>
                    </Button>
                    {linkedProposalId ? (
                      <Button asChild size="lg" variant="outline">
                        <Link href={`/proposals/${linkedProposalId}`}>Proposal Detail</Link>
                      </Button>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            ) : null}
          </FormSection>
        </div>
      ) : null}

      <StickyFormActions>
        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={() => {
            if (activeTabIndex > 0) {
              setActiveTab(workspaceTabs[activeTabIndex - 1].id);
            }
          }}
          disabled={activeTabIndex === 0}
        >
          Previous Tab
        </Button>
        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={() => {
            if (activeTabIndex < workspaceTabs.length - 1) {
              setActiveTab(workspaceTabs[activeTabIndex + 1].id);
            }
          }}
          disabled={activeTabIndex === workspaceTabs.length - 1}
        >
          Next Tab
        </Button>
        <Button type="button" size="lg" variant="outline" onClick={handleSaveDraft}>
          Save Draft
        </Button>
        <Button type="button" size="lg" onClick={handleMarkReady}>
          Mark Ready for Proposal
        </Button>
      </StickyFormActions>
    </form>
  );
}
