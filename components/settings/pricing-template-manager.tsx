"use client";

import { useDeferredValue, useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLiveQuery } from "dexie-react-hooks";
import { Plus, ReceiptText } from "lucide-react";
import { toast } from "sonner";

import { EmptyState } from "@/components/shared/empty-state";
import { FieldError, FormSection } from "@/components/shared/form-parts";
import { ListSkeleton } from "@/components/shared/list-skeleton";
import { SearchToolbar } from "@/components/shared/search-toolbar";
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
import { pricingTemplateService } from "@/lib/services/pricing-template-service";
import type { PricingTemplate } from "@/lib/types/entities";
import { formatDateTime } from "@/lib/utils/dates";
import { formatCurrency, formatPercent } from "@/lib/utils/formatters";
import {
  walkthroughConditions,
  walkthroughFrequencyOptions,
} from "@/lib/utils/walkthroughs";
import {
  pricingTemplateFormSchema,
  type PricingTemplateFormValues,
} from "@/lib/validators/pricing-template-validator";
import { parseNumericInput } from "@/lib/validators/walkthrough-validators";

function toNumericDisplay(value: number | null) {
  return value === null ? "" : String(value);
}

function toFormValues(
  template?: PricingTemplate | null,
): PricingTemplateFormValues {
  return {
    buildingType: template?.buildingType ?? "",
    serviceType: template?.serviceType ?? "",
    condition: template?.condition ?? "",
    frequency: template?.frequency ?? "",
    squareFootageRangeMin: toNumericDisplay(template?.squareFootageRangeMin ?? null),
    squareFootageRangeMax: toNumericDisplay(template?.squareFootageRangeMax ?? null),
    estimatedHours: toNumericDisplay(template?.estimatedHours ?? null),
    targetMargin: toNumericDisplay(template?.targetMargin ?? null),
    recommendedRangeMin: toNumericDisplay(template?.recommendedRangeMin ?? null),
    recommendedRangeMax: toNumericDisplay(template?.recommendedRangeMax ?? null),
    notes: template?.notes ?? "",
    active: template?.active ?? true,
  };
}

export function PricingTemplateManager() {
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const deferredSearch = useDeferredValue(search);
  const templates = useLiveQuery(
    () => pricingTemplateService.listTemplates(deferredSearch),
    [deferredSearch],
  );
  const editingTemplate =
    templates?.find((template) => template.id === editingId) ?? null;
  const form = useForm<PricingTemplateFormValues>({
    resolver: zodResolver(pricingTemplateFormSchema),
    defaultValues: toFormValues(),
  });

  useEffect(() => {
    if (!dialogOpen) {
      return;
    }

    form.reset(toFormValues(editingTemplate));
  }, [dialogOpen, editingTemplate, form]);

  function handleDialogChange(open: boolean) {
    setDialogOpen(open);

    if (!open) {
      setEditingId(null);
      form.reset(toFormValues());
    }
  }

  async function handleToggleActive(template: PricingTemplate) {
    try {
      await pricingTemplateService.setTemplateActive(template.id, !template.active);
      toast.success(
        template.active
          ? "Pricing template deactivated."
          : "Pricing template reactivated.",
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to update the pricing template.",
      );
    }
  }

  return (
    <>
      <FormSection
        title="Pricing Templates"
        description="Use templates as internal guidance inputs for the walkthrough pricing assistant. They suggest a range, but they never force the final quote."
      >
        <div className="space-y-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <SearchToolbar
              value={search}
              onChange={setSearch}
              placeholder="Search by building type, service type, condition, or notes"
            />
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">
                {templates?.filter((template) => template.active).length ?? 0} active
              </Badge>
              <Badge variant="outline">{templates?.length ?? 0} total</Badge>
              <Button
                size="lg"
                onClick={() => {
                  setEditingId(null);
                  form.reset(toFormValues());
                  setDialogOpen(true);
                }}
              >
                <Plus className="size-4" />
                New Template
              </Button>
            </div>
          </div>

          {!templates ? (
            <ListSkeleton count={3} />
          ) : templates.length === 0 ? (
            <EmptyState
              icon={ReceiptText}
              title="No pricing templates yet"
              description="Create internal guidance ranges for the pricing assistant to reference during walkthroughs."
            />
          ) : (
            <div className="grid gap-4">
              {templates.map((template) => (
                <Card key={template.id} className="border-border/70 bg-background/75">
                  <CardHeader className="border-b border-border/60">
                    <div className="flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between">
                      <div>
                        <CardTitle>
                          {template.buildingType} / {template.serviceType}
                        </CardTitle>
                        <p className="mt-2 text-sm text-muted-foreground">
                          {template.notes || "No internal notes attached."}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Badge variant={template.active ? "default" : "outline"}>
                          {template.active ? "Active" : "Inactive"}
                        </Badge>
                        {template.condition ? (
                          <Badge variant="secondary">{template.condition}</Badge>
                        ) : null}
                        {template.frequency ? (
                          <Badge variant="secondary">{template.frequency}</Badge>
                        ) : null}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="grid gap-5 px-5 py-5 xl:grid-cols-[0.95fr_1.05fr]">
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="rounded-[1.25rem] border border-border/70 bg-white p-4">
                        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                          Square Footage Range
                        </p>
                        <p className="mt-3 text-lg text-foreground">
                          {template.squareFootageRangeMin !== null ||
                          template.squareFootageRangeMax !== null
                            ? `${template.squareFootageRangeMin?.toLocaleString() ?? 0} - ${template.squareFootageRangeMax?.toLocaleString() ?? 0}`
                            : "Open range"}
                        </p>
                      </div>
                      <div className="rounded-[1.25rem] border border-border/70 bg-white p-4">
                        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                          Estimated Hours
                        </p>
                        <p className="mt-3 text-lg text-foreground">
                          {template.estimatedHours ?? "Not set"}
                        </p>
                      </div>
                      <div className="rounded-[1.25rem] border border-border/70 bg-white p-4">
                        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                          Target Margin
                        </p>
                        <p className="mt-3 text-lg text-foreground">
                          {formatPercent(template.targetMargin)}
                        </p>
                      </div>
                      <div className="rounded-[1.25rem] border border-border/70 bg-white p-4">
                        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                          Recommended Range
                        </p>
                        <p className="mt-3 text-lg text-foreground">
                          {template.recommendedRangeMin !== null ||
                          template.recommendedRangeMax !== null
                            ? `${formatCurrency(template.recommendedRangeMin)} - ${formatCurrency(template.recommendedRangeMax)}`
                            : "Not set"}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col gap-3 xl:items-end xl:justify-between">
                      <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                        Updated {formatDateTime(template.updatedAt)}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setEditingId(template.id);
                            setDialogOpen(true);
                          }}
                        >
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void handleToggleActive(template)}
                        >
                          {template.active ? "Deactivate" : "Reactivate"}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </FormSection>

      <Dialog open={dialogOpen} onOpenChange={handleDialogChange}>
        <DialogContent className="sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>
              {editingTemplate ? "Edit Pricing Template" : "Create Pricing Template"}
            </DialogTitle>
            <DialogDescription>
              Templates guide the internal assistant with labor and price-range
              expectations while keeping the quote builder manual.
            </DialogDescription>
          </DialogHeader>

          <form
            className="space-y-5"
            onSubmit={form.handleSubmit(async (values) => {
              const payload = {
                buildingType: values.buildingType,
                serviceType: values.serviceType,
                condition: values.condition,
                frequency: values.frequency,
                squareFootageRangeMin: parseNumericInput(values.squareFootageRangeMin),
                squareFootageRangeMax: parseNumericInput(values.squareFootageRangeMax),
                estimatedHours: parseNumericInput(values.estimatedHours),
                targetMargin: parseNumericInput(values.targetMargin),
                recommendedRangeMin: parseNumericInput(values.recommendedRangeMin),
                recommendedRangeMax: parseNumericInput(values.recommendedRangeMax),
                notes: values.notes,
                active: values.active,
              };

              try {
                if (editingTemplate) {
                  await pricingTemplateService.updateTemplate(
                    editingTemplate.id,
                    payload,
                  );
                  toast.success("Pricing template updated.");
                } else {
                  await pricingTemplateService.createTemplate(payload);
                  toast.success("Pricing template created.");
                }

                handleDialogChange(false);
              } catch (error) {
                toast.error(
                  error instanceof Error
                    ? error.message
                    : "Unable to save the pricing template.",
                );
              }
            })}
          >
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <Label htmlFor="template-building-type">Building Type</Label>
                <Input
                  id="template-building-type"
                  className="mt-2"
                  {...form.register("buildingType")}
                />
                <FieldError
                  message={form.formState.errors.buildingType?.message}
                />
              </div>
              <div>
                <Label htmlFor="template-service-type">Service Type</Label>
                <Input
                  id="template-service-type"
                  className="mt-2"
                  {...form.register("serviceType")}
                />
                <FieldError
                  message={form.formState.errors.serviceType?.message}
                />
              </div>
              <div>
                <Label>Condition</Label>
                <Controller
                  control={form.control}
                  name="condition"
                  render={({ field }) => (
                    <div className="mt-2">
                      <Select
                        value={field.value || "__all"}
                        onValueChange={(value) =>
                          field.onChange(value === "__all" ? "" : value)
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__all">Any condition</SelectItem>
                          {walkthroughConditions.map((condition) => (
                            <SelectItem key={condition} value={condition}>
                              {condition}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                />
                <FieldError message={form.formState.errors.condition?.message} />
              </div>
              <div>
                <Label>Frequency</Label>
                <Controller
                  control={form.control}
                  name="frequency"
                  render={({ field }) => (
                    <div className="mt-2">
                      <Select
                        value={field.value || "__all"}
                        onValueChange={(value) =>
                          field.onChange(value === "__all" ? "" : value)
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__all">Flexible frequency</SelectItem>
                          {walkthroughFrequencyOptions.map((frequency) => (
                            <SelectItem key={frequency} value={frequency}>
                              {frequency}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                />
                <FieldError message={form.formState.errors.frequency?.message} />
              </div>
              <div>
                <Label htmlFor="template-sqft-min">Square Footage Min</Label>
                <Input
                  id="template-sqft-min"
                  type="number"
                  className="mt-2"
                  {...form.register("squareFootageRangeMin")}
                />
                <FieldError
                  message={form.formState.errors.squareFootageRangeMin?.message}
                />
              </div>
              <div>
                <Label htmlFor="template-sqft-max">Square Footage Max</Label>
                <Input
                  id="template-sqft-max"
                  type="number"
                  className="mt-2"
                  {...form.register("squareFootageRangeMax")}
                />
                <FieldError
                  message={form.formState.errors.squareFootageRangeMax?.message}
                />
              </div>
              <div>
                <Label htmlFor="template-hours">Estimated Hours</Label>
                <Input
                  id="template-hours"
                  type="number"
                  className="mt-2"
                  {...form.register("estimatedHours")}
                />
                <FieldError
                  message={form.formState.errors.estimatedHours?.message}
                />
              </div>
              <div>
                <Label htmlFor="template-target-margin">Target Margin (%)</Label>
                <Input
                  id="template-target-margin"
                  type="number"
                  className="mt-2"
                  {...form.register("targetMargin")}
                />
                <FieldError
                  message={form.formState.errors.targetMargin?.message}
                />
              </div>
              <div>
                <Label htmlFor="template-range-min">Recommended Range Min</Label>
                <Input
                  id="template-range-min"
                  type="number"
                  className="mt-2"
                  {...form.register("recommendedRangeMin")}
                />
                <FieldError
                  message={form.formState.errors.recommendedRangeMin?.message}
                />
              </div>
              <div>
                <Label htmlFor="template-range-max">Recommended Range Max</Label>
                <Input
                  id="template-range-max"
                  type="number"
                  className="mt-2"
                  {...form.register("recommendedRangeMax")}
                />
                <FieldError
                  message={form.formState.errors.recommendedRangeMax?.message}
                />
              </div>
              <div className="md:col-span-2">
                <Label htmlFor="template-notes">Notes</Label>
                <Textarea
                  id="template-notes"
                  className="mt-2"
                  {...form.register("notes")}
                />
                <FieldError message={form.formState.errors.notes?.message} />
              </div>
              <div className="md:col-span-2 rounded-[1.25rem] border border-border/70 bg-background/75 px-4 py-4">
                <Controller
                  control={form.control}
                  name="active"
                  render={({ field }) => (
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <p className="font-medium text-foreground">Active</p>
                        <p className="text-sm leading-6 text-muted-foreground">
                          Inactive templates remain stored locally but stop
                          contributing to pricing assistant matches.
                        </p>
                      </div>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </div>
                  )}
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleDialogChange(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting
                  ? "Saving..."
                  : editingTemplate
                    ? "Save Changes"
                    : "Create Template"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
