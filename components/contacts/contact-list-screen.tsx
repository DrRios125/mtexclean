"use client";

import Link from "next/link";
import { useDeferredValue, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { toast } from "sonner";
import { Building2, Users } from "lucide-react";

import { DeleteConfirmation } from "@/components/shared/delete-confirmation";
import { EmptyState } from "@/components/shared/empty-state";
import { ListSkeleton } from "@/components/shared/list-skeleton";
import { PageIntro } from "@/components/shared/page-intro";
import { SearchToolbar } from "@/components/shared/search-toolbar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { contactService } from "@/lib/services/contact-service";
import { formatPhone } from "@/lib/utils/formatters";

export function ContactListScreen() {
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const contacts = useLiveQuery(
    () => contactService.listContacts(deferredSearch),
    [deferredSearch],
  );

  if (!contacts) {
    return <ListSkeleton count={4} />;
  }

  return (
    <div className="space-y-6">
      <PageIntro
        eyebrow="Relationship Map"
        title="Contacts"
        description="Track decision-makers, site managers, and primary client contacts in one place."
        actions={
          <Button asChild size="lg">
            <Link href="/contacts/new">New Contact</Link>
          </Button>
        }
      />

      <SearchToolbar
        value={search}
        onChange={setSearch}
        placeholder="Search by name, title, phone, email, or client"
      />

      {contacts.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No contacts found"
          description="Add your first contact or clear the search to view saved people."
          actionHref="/contacts/new"
          actionLabel="Add Contact"
        />
      ) : (
        <div className="grid gap-4">
          {contacts.map((contact) => (
            <Card key={contact.id} className="border-white/80 bg-white/88">
              <CardContent className="space-y-4 px-5 py-5">
                <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="font-heading text-3xl text-foreground">
                        {contact.name}
                      </h2>
                      {contact.isPrimary ? <Badge>Primary</Badge> : null}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {contact.title || "Title not recorded"}
                    </p>
                    <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
                      <span>{contact.phone ? formatPhone(contact.phone) : "Phone not recorded"}</span>
                      <span>{contact.email || "Email not recorded"}</span>
                    </div>
                    <div className="inline-flex items-center gap-2 rounded-full bg-secondary/55 px-3 py-1 text-sm text-secondary-foreground">
                      <Building2 className="size-4" />
                      <span>{contact.client?.companyName ?? "Client missing"}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <Button asChild size="lg" variant="outline">
                      <Link href={`/contacts/${contact.id}/edit`}>Edit</Link>
                    </Button>
                    {contact.client ? (
                      <Button asChild size="lg" variant="outline">
                        <Link href={`/clients/${contact.client.id}`}>View Client</Link>
                      </Button>
                    ) : null}
                    <DeleteConfirmation
                      title="Delete this contact?"
                      description="The contact will be removed from local storage."
                      onConfirm={async () => {
                        await contactService.deleteContact(contact.id);
                        toast.success("Contact deleted.");
                      }}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
