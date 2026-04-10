"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLiveQuery } from "dexie-react-hooks";
import { toast } from "sonner";
import { MapPinned } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import {
  FieldError,
  FormSection,
  StickyFormActions,
} from "@/components/shared/form-parts";
import { ListSkeleton } from "@/components/shared/list-skeleton";
import { PageIntro } from "@/components/shared/page-intro";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { clientService } from "@/lib/services/client-service";
import { locationService } from "@/lib/services/location-service";
import {
  locationFormSchema,
  type LocationFormValues,
} from "@/lib/validators/location-validator";

function toFormValues(
  location?: Awaited<ReturnType<typeof locationService.getLocationById>> | null,
  initialClientId?: string,
): LocationFormValues {
  return {
    clientId: location?.clientId ?? initialClientId ?? "",
    serviceAddress: location?.serviceAddress ?? "",
    billingAddress: location?.billingAddress ?? "",
    buildingType: location?.buildingType ?? "",
    squareFootage:
      location?.squareFootage === null || location?.squareFootage === undefined
        ? ""
        : String(location.squareFootage),
    notes: location?.notes ?? "",
  };
}

export function LocationFormScreen({
  locationId,
  initialClientId,
}: {
  locationId?: string;
  initialClientId?: string;
}) {
  const router = useRouter();
  const clients = useLiveQuery(() => clientService.listClients(), []);
  const existingLocation = useLiveQuery(
    () =>
      locationId
        ? locationService
            .getLocationById(locationId)
            .then((location) => location ?? null)
        : Promise.resolve(null),
    [locationId],
  );

  const form = useForm<LocationFormValues>({
    resolver: zodResolver(locationFormSchema),
    defaultValues: toFormValues(undefined, initialClientId),
  });

  useEffect(() => {
    if (existingLocation) {
      form.reset(toFormValues(existingLocation, initialClientId));
    }
  }, [existingLocation, form, initialClientId]);

  if (!clients || (locationId && existingLocation === undefined)) {
    return <ListSkeleton count={2} />;
  }

  if (locationId && existingLocation === null) {
    return (
      <EmptyState
        icon={MapPinned}
        title="Location not found"
        description="The selected location is not available in local storage."
        actionHref="/locations"
        actionLabel="Back to Locations"
      />
    );
  }

  if (clients.length === 0) {
    return (
      <EmptyState
        icon={MapPinned}
        title="Add a client first"
        description="Locations must belong to a client record. Create the account before saving a service site."
        actionHref="/clients/new"
        actionLabel="Create Client"
      />
    );
  }

  return (
    <form
      className="space-y-6"
      onSubmit={form.handleSubmit(async (values) => {
        const payload = {
          ...values,
          squareFootage:
            values.squareFootage.trim().length > 0
              ? Number(values.squareFootage)
              : null,
        };

        try {
          if (locationId) {
            await locationService.updateLocation(locationId, payload);
            toast.success("Location updated.");
            router.replace("/locations");
            return;
          }

          const created = await locationService.createLocation(payload);
          toast.success("Location created.");
          router.replace(
            initialClientId ? `/clients/${created.clientId}` : "/locations",
          );
        } catch (error) {
          toast.error(
            error instanceof Error ? error.message : "Unable to save the location.",
          );
        }
      })}
    >
      <PageIntro
        eyebrow="Locations"
        title={locationId ? "Update Location" : "Add Location"}
        description="Link each service site to the right client so walkthroughs, pricing, and proposals can scale later."
      />

      <FormSection
        title="Site Details"
        description="A client relationship is required. Service and billing details can stay lightweight for Phase 1."
      >
        <div className="grid gap-5 md:grid-cols-2">
          <div className="md:col-span-2">
            <Label>Linked Client</Label>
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

          <div>
            <Label htmlFor="buildingType">Building Type</Label>
            <Input
              id="buildingType"
              placeholder="Medical Office"
              className="mt-2"
              {...form.register("buildingType")}
            />
            <FieldError message={form.formState.errors.buildingType?.message} />
          </div>

          <div>
            <Label htmlFor="squareFootage">Square Footage</Label>
            <Input
              id="squareFootage"
              type="number"
              placeholder="28500"
              className="mt-2"
              {...form.register("squareFootage")}
            />
            <FieldError message={form.formState.errors.squareFootage?.message} />
          </div>

          <div>
            <Label htmlFor="serviceAddress">Service Address</Label>
            <Textarea
              id="serviceAddress"
              placeholder="4100 North Ridge Blvd&#10;Fort Worth, TX 76109"
              className="mt-2"
              {...form.register("serviceAddress")}
            />
            <FieldError message={form.formState.errors.serviceAddress?.message} />
          </div>

          <div>
            <Label htmlFor="billingAddress">Billing Address</Label>
            <Textarea
              id="billingAddress"
              placeholder="PO Box 4100&#10;Fort Worth, TX 76109"
              className="mt-2"
              {...form.register("billingAddress")}
            />
            <FieldError message={form.formState.errors.billingAddress?.message} />
          </div>

          <div className="md:col-span-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              placeholder="Useful context about the site, scope, access, or timing."
              className="mt-2"
              {...form.register("notes")}
            />
            <FieldError message={form.formState.errors.notes?.message} />
          </div>
        </div>
      </FormSection>

      <StickyFormActions>
        <Button variant="outline" size="lg" asChild>
          <Link href={locationId ? "/locations" : initialClientId ? `/clients/${initialClientId}` : "/locations"}>
            Cancel
          </Link>
        </Button>
        <Button type="submit" size="lg" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting
            ? "Saving..."
            : locationId
              ? "Save Changes"
              : "Create Location"}
        </Button>
      </StickyFormActions>
    </form>
  );
}
