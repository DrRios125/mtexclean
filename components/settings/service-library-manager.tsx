"use client";

import { useDeferredValue, useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLiveQuery } from "dexie-react-hooks";
import { Plus, Sparkles } from "lucide-react";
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
import { serviceLibraryService } from "@/lib/services/service-library-service";
import type {
  PricingSuggestionType,
  ServiceLibraryItem,
} from "@/lib/types/entities";
import { formatDateTime } from "@/lib/utils/dates";
import {
  serviceLibraryFormSchema,
  type ServiceLibraryFormValues,
} from "@/lib/validators/service-library-validator";

const pricingSuggestionOptions: PricingSuggestionType[] = [
  "flat",
  "range",
  "per-square-foot",
  "hours-based",
  "custom",
];

function toFormValues(service?: ServiceLibraryItem | null): ServiceLibraryFormValues {
  return {
    category: service?.category ?? "",
    name: service?.name ?? "",
    defaultDescription: service?.defaultDescription ?? "",
    defaultScopeBullet: service?.defaultScopeBullet ?? "",
    pricingSuggestionType: service?.pricingSuggestionType ?? "range",
    defaultPricingHintsJson:
      service?.defaultPricingHintsJson ?? JSON.stringify({ notes: [] }, null, 2),
    active: service?.active ?? true,
  };
}

export function ServiceLibraryManager() {
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const deferredSearch = useDeferredValue(search);
  const services = useLiveQuery(
    () => serviceLibraryService.listServices(deferredSearch),
    [deferredSearch],
  );
  const editingService =
    services?.find((service) => service.id === editingId) ?? null;
  const form = useForm<ServiceLibraryFormValues>({
    resolver: zodResolver(serviceLibraryFormSchema),
    defaultValues: toFormValues(),
  });

  useEffect(() => {
    if (!dialogOpen) {
      return;
    }

    form.reset(toFormValues(editingService));
  }, [dialogOpen, editingService, form]);

  function handleDialogChange(open: boolean) {
    setDialogOpen(open);

    if (!open) {
      setEditingId(null);
      form.reset(toFormValues());
    }
  }

  async function handleToggleActive(service: ServiceLibraryItem) {
    try {
      await serviceLibraryService.setServiceActive(service.id, !service.active);
      toast.success(
        service.active ? "Service deactivated." : "Service reactivated.",
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to update the service.",
      );
    }
  }

  return (
    <>
      <FormSection
        title="Service Library"
        description="Maintain reusable service definitions and pricing hints that will later feed scope writing and proposal content."
      >
        <div className="space-y-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <SearchToolbar
              value={search}
              onChange={setSearch}
              placeholder="Search by category, service name, or pricing style"
            />
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">
                {services?.filter((service) => service.active).length ?? 0} active
              </Badge>
              <Badge variant="outline">{services?.length ?? 0} total</Badge>
              <Button
                size="lg"
                onClick={() => {
                  setEditingId(null);
                  form.reset(toFormValues());
                  setDialogOpen(true);
                }}
              >
                <Plus className="size-4" />
                New Service
              </Button>
            </div>
          </div>

          {!services ? (
            <ListSkeleton count={3} />
          ) : services.length === 0 ? (
            <EmptyState
              icon={Sparkles}
              title="No service library entries yet"
              description="Add reusable services so pricing and scope-building have a clean internal source of truth."
            />
          ) : (
            <div className="grid gap-4 xl:grid-cols-2">
              {services.map((service) => (
                <Card key={service.id} className="border-border/70 bg-background/75">
                  <CardHeader className="border-b border-border/60">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                      <div>
                        <CardTitle>{service.name}</CardTitle>
                        <p className="mt-2 text-sm text-muted-foreground">
                          {service.category}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Badge variant={service.active ? "default" : "outline"}>
                          {service.active ? "Active" : "Inactive"}
                        </Badge>
                        <Badge variant="secondary">
                          {service.pricingSuggestionType}
                        </Badge>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4 px-5 py-5">
                    <div className="space-y-2 text-sm leading-6 text-muted-foreground">
                      <p>{service.defaultDescription || "No default description yet."}</p>
                      <p>
                        <span className="font-medium text-foreground">Scope bullet:</span>{" "}
                        {service.defaultScopeBullet || "Not set"}
                      </p>
                    </div>
                    <div className="rounded-[1.25rem] border border-dashed border-border/70 bg-white/80 p-4">
                      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                        Pricing Hints JSON
                      </p>
                      <pre className="mt-3 overflow-x-auto whitespace-pre-wrap break-words font-mono text-xs leading-6 text-muted-foreground">
                        {service.defaultPricingHintsJson}
                      </pre>
                    </div>
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                      <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                        Updated {formatDateTime(service.updatedAt)}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setEditingId(service.id);
                            setDialogOpen(true);
                          }}
                        >
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void handleToggleActive(service)}
                        >
                          {service.active ? "Deactivate" : "Reactivate"}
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
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              {editingService ? "Edit Service" : "Create Service"}
            </DialogTitle>
            <DialogDescription>
              Define reusable service details and internal pricing hints for later
              proposal scope generation.
            </DialogDescription>
          </DialogHeader>

          <form
            className="space-y-5"
            onSubmit={form.handleSubmit(async (values) => {
              try {
                if (editingService) {
                  await serviceLibraryService.updateService(editingService.id, values);
                  toast.success("Service updated.");
                } else {
                  await serviceLibraryService.createService(values);
                  toast.success("Service created.");
                }

                handleDialogChange(false);
              } catch (error) {
                toast.error(
                  error instanceof Error
                    ? error.message
                    : "Unable to save the service.",
                );
              }
            })}
          >
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <Label htmlFor="service-category">Category</Label>
                <Input
                  id="service-category"
                  className="mt-2"
                  {...form.register("category")}
                />
                <FieldError message={form.formState.errors.category?.message} />
              </div>
              <div>
                <Label htmlFor="service-name">Name</Label>
                <Input
                  id="service-name"
                  className="mt-2"
                  {...form.register("name")}
                />
                <FieldError message={form.formState.errors.name?.message} />
              </div>
              <div className="md:col-span-2">
                <Label>Pricing Suggestion Type</Label>
                <Controller
                  control={form.control}
                  name="pricingSuggestionType"
                  render={({ field }) => (
                    <div className="mt-2">
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {pricingSuggestionOptions.map((option) => (
                            <SelectItem key={option} value={option}>
                              {option}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                />
                <FieldError
                  message={form.formState.errors.pricingSuggestionType?.message}
                />
              </div>
              <div className="md:col-span-2">
                <Label htmlFor="service-description">Default Description</Label>
                <Textarea
                  id="service-description"
                  className="mt-2"
                  {...form.register("defaultDescription")}
                />
                <FieldError
                  message={form.formState.errors.defaultDescription?.message}
                />
              </div>
              <div className="md:col-span-2">
                <Label htmlFor="service-scope-bullet">Default Scope Bullet</Label>
                <Textarea
                  id="service-scope-bullet"
                  className="mt-2"
                  {...form.register("defaultScopeBullet")}
                />
                <FieldError
                  message={form.formState.errors.defaultScopeBullet?.message}
                />
              </div>
              <div className="md:col-span-2">
                <Label htmlFor="service-hints">Default Pricing Hints JSON</Label>
                <Textarea
                  id="service-hints"
                  className="mt-2 min-h-48 font-mono text-sm"
                  {...form.register("defaultPricingHintsJson")}
                />
                <FieldError
                  message={form.formState.errors.defaultPricingHintsJson?.message}
                />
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
                          Inactive services stay in local history but stop appearing
                          as active library options.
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
                  : editingService
                    ? "Save Changes"
                    : "Create Service"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
