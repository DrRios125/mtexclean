"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";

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
import { Textarea } from "@/components/ui/textarea";
import { clientService } from "@/lib/services/client-service";
import {
  clientFormSchema,
  type ClientFormValues,
} from "@/lib/validators/client-validator";
import { useLiveQuery } from "dexie-react-hooks";
import { Building2 } from "lucide-react";

function toFormValues(client?: Awaited<ReturnType<typeof clientService.getClientById>>) {
  return {
    companyName: client?.companyName ?? "",
    currentCleaningProvider: client?.currentCleaningProvider ?? "",
    referredBy: client?.referredBy ?? "",
    notes: client?.notes ?? "",
  };
}

export function ClientFormScreen({ clientId }: { clientId?: string }) {
  const router = useRouter();
  const existingClient = useLiveQuery(
    () =>
      clientId
        ? clientService.getClientById(clientId).then((client) => client ?? null)
        : Promise.resolve(null),
    [clientId],
  );

  const form = useForm<ClientFormValues>({
    resolver: zodResolver(clientFormSchema),
    defaultValues: toFormValues(),
  });

  useEffect(() => {
    if (existingClient) {
      form.reset(toFormValues(existingClient));
    }
  }, [existingClient, form]);

  if (clientId && existingClient === undefined) {
    return <ListSkeleton count={2} />;
  }

  if (clientId && existingClient === null) {
    return (
      <EmptyState
        icon={Building2}
        title="Client not found"
        description="The requested client record is not available in local storage."
        actionHref="/clients"
        actionLabel="Back to Clients"
      />
    );
  }

  return (
    <form
      className="space-y-6"
      onSubmit={form.handleSubmit(async (values) => {
        try {
          if (clientId) {
            await clientService.updateClient(clientId, values);
            toast.success("Client updated.");
            router.replace(`/clients/${clientId}`);
          } else {
            const created = await clientService.createClient(values);
            toast.success("Client created.");
            router.replace(`/clients/${created.id}`);
          }
        } catch (error) {
          toast.error(
            error instanceof Error ? error.message : "Unable to save the client.",
          );
        }
      })}
    >
      <PageIntro
        eyebrow="Clients"
        title={clientId ? "Update Client Account" : "Create Client Account"}
        description="Capture the account profile now so walkthroughs, proposals, and reminders can plug into it later."
      />

      <FormSection
        title="Company Overview"
        description="Only the company name is required in Phase 1. The rest is here to support future walkthrough and proposal context."
      >
        <div className="grid gap-5 md:grid-cols-2">
          <div className="md:col-span-2">
            <Label htmlFor="companyName">Company Name</Label>
            <Input
              id="companyName"
              placeholder="North Ridge Medical Plaza"
              className="mt-2"
              {...form.register("companyName")}
            />
            <FieldError message={form.formState.errors.companyName?.message} />
          </div>

          <div>
            <Label htmlFor="currentCleaningProvider">Current Cleaning Provider</Label>
            <Input
              id="currentCleaningProvider"
              placeholder="Sparkle Facility Services"
              className="mt-2"
              {...form.register("currentCleaningProvider")}
            />
            <FieldError
              message={form.formState.errors.currentCleaningProvider?.message}
            />
          </div>

          <div>
            <Label htmlFor="referredBy">Referred By</Label>
            <Input
              id="referredBy"
              placeholder="Dr. Elaine Rogers"
              className="mt-2"
              {...form.register("referredBy")}
            />
            <FieldError message={form.formState.errors.referredBy?.message} />
          </div>

          <div className="md:col-span-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              placeholder="Anything useful before pricing, walkthroughs, or follow-up."
              className="mt-2"
              {...form.register("notes")}
            />
            <FieldError message={form.formState.errors.notes?.message} />
          </div>
        </div>
      </FormSection>

      <StickyFormActions>
        <Button variant="outline" size="lg" asChild>
          <Link href={clientId ? `/clients/${clientId}` : "/clients"}>Cancel</Link>
        </Button>
        <Button type="submit" size="lg" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting
            ? "Saving..."
            : clientId
              ? "Save Changes"
              : "Create Client"}
        </Button>
      </StickyFormActions>
    </form>
  );
}
