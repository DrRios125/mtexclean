"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLiveQuery } from "dexie-react-hooks";
import { toast } from "sonner";
import { Users } from "lucide-react";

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
import { Switch } from "@/components/ui/switch";
import { clientService } from "@/lib/services/client-service";
import { contactService } from "@/lib/services/contact-service";
import {
  contactFormSchema,
  type ContactFormValues,
} from "@/lib/validators/contact-validator";

function toFormValues(
  contact?: Awaited<ReturnType<typeof contactService.getContactById>> | null,
  initialClientId?: string,
): ContactFormValues {
  return {
    clientId: contact?.clientId ?? initialClientId ?? "",
    name: contact?.name ?? "",
    title: contact?.title ?? "",
    phone: contact?.phone ?? "",
    email: contact?.email ?? "",
    isPrimary: contact?.isPrimary ?? false,
  };
}

export function ContactFormScreen({
  contactId,
  initialClientId,
}: {
  contactId?: string;
  initialClientId?: string;
}) {
  const router = useRouter();
  const clients = useLiveQuery(() => clientService.listClients(), []);
  const existingContact = useLiveQuery(
    () =>
      contactId
        ? contactService.getContactById(contactId).then((contact) => contact ?? null)
        : Promise.resolve(null),
    [contactId],
  );

  const form = useForm<ContactFormValues>({
    resolver: zodResolver(contactFormSchema),
    defaultValues: toFormValues(undefined, initialClientId),
  });

  useEffect(() => {
    if (existingContact) {
      form.reset(toFormValues(existingContact, initialClientId));
    }
  }, [existingContact, form, initialClientId]);

  if (!clients || (contactId && existingContact === undefined)) {
    return <ListSkeleton count={2} />;
  }

  if (contactId && existingContact === null) {
    return (
      <EmptyState
        icon={Users}
        title="Contact not found"
        description="The selected contact is not available in local storage."
        actionHref="/contacts"
        actionLabel="Back to Contacts"
      />
    );
  }

  if (clients.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title="Add a client first"
        description="Contacts must belong to a client record. Create a client account before adding people."
        actionHref="/clients/new"
        actionLabel="Create Client"
      />
    );
  }

  return (
    <form
      className="space-y-6"
      onSubmit={form.handleSubmit(async (values) => {
        try {
          if (contactId) {
            const updated = await contactService.updateContact(contactId, values);
            toast.success("Contact updated.");
            router.replace("/contacts");
            return updated;
          }

          const created = await contactService.createContact(values);
          toast.success("Contact created.");
          router.replace(
            initialClientId ? `/clients/${created.clientId}` : "/contacts",
          );
        } catch (error) {
          toast.error(
            error instanceof Error ? error.message : "Unable to save the contact.",
          );
        }
      })}
    >
      <PageIntro
        eyebrow="Contacts"
        title={contactId ? "Update Contact" : "Add Contact"}
        description="Keep the right people tied to the right client so future walkthroughs and proposals have clear ownership."
      />

      <FormSection
        title="Contact Details"
        description="A client relationship and contact name are required in Phase 1."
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
            <Label htmlFor="name">Contact Name</Label>
            <Input
              id="name"
              placeholder="Maya Patel"
              className="mt-2"
              {...form.register("name")}
            />
            <FieldError message={form.formState.errors.name?.message} />
          </div>

          <div>
            <Label htmlFor="title">Title</Label>
            <Input
              id="title"
              placeholder="Operations Director"
              className="mt-2"
              {...form.register("title")}
            />
            <FieldError message={form.formState.errors.title?.message} />
          </div>

          <div>
            <Label htmlFor="phone">Phone</Label>
            <Input
              id="phone"
              type="tel"
              placeholder="8175550186"
              className="mt-2"
              {...form.register("phone")}
            />
            <FieldError message={form.formState.errors.phone?.message} />
          </div>

          <div>
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              placeholder="maya.patel@example.com"
              className="mt-2"
              {...form.register("email")}
            />
            <FieldError message={form.formState.errors.email?.message} />
          </div>

          <div className="md:col-span-2">
            <Controller
              control={form.control}
              name="isPrimary"
              render={({ field }) => (
                <div className="flex items-center justify-between rounded-[1.5rem] border border-border/70 bg-background/70 px-4 py-4">
                  <div>
                    <p className="font-medium text-foreground">Primary Contact</p>
                    <p className="text-sm leading-6 text-muted-foreground">
                      Mark this person as the main point of contact for the linked client.
                    </p>
                  </div>
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                </div>
              )}
            />
          </div>
        </div>
      </FormSection>

      <StickyFormActions>
        <Button variant="outline" size="lg" asChild>
          <Link href={contactId ? "/contacts" : initialClientId ? `/clients/${initialClientId}` : "/contacts"}>
            Cancel
          </Link>
        </Button>
        <Button type="submit" size="lg" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting
            ? "Saving..."
            : contactId
              ? "Save Changes"
              : "Create Contact"}
        </Button>
      </StickyFormActions>
    </form>
  );
}
