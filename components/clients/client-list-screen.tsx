"use client";

import Link from "next/link";
import { useDeferredValue, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Building2, CircleUserRound, MapPinned, NotebookPen } from "lucide-react";
import { toast } from "sonner";

import { DeleteConfirmation } from "@/components/shared/delete-confirmation";
import { EmptyState } from "@/components/shared/empty-state";
import { ListSkeleton } from "@/components/shared/list-skeleton";
import { PageIntro } from "@/components/shared/page-intro";
import { SearchToolbar } from "@/components/shared/search-toolbar";
import { RecordSyncBadge } from "@/components/sync/record-sync-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { clientService } from "@/lib/services/client-service";
import { formatDate } from "@/lib/utils/dates";

export function ClientListScreen() {
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const clients = useLiveQuery(
    () => clientService.listClients(deferredSearch),
    [deferredSearch],
  );

  if (!clients) {
    return <ListSkeleton count={4} />;
  }

  return (
    <div className="space-y-6">
      <PageIntro
        eyebrow="Accounts"
        title="Client Accounts"
        description="Every account starts here. Build the company profile first, then link contacts and locations as you gather details in the field."
        actions={
          <Button asChild size="lg">
            <Link href="/clients/new">New Client</Link>
          </Button>
        }
      />

      <SearchToolbar
        value={search}
        onChange={setSearch}
        placeholder="Search by company, referral source, provider, or notes"
      />

      {clients.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No client matches yet"
          description="Create the first client record or adjust the search to see saved accounts."
          actionHref="/clients/new"
          actionLabel="Create Client"
        />
      ) : (
        <div className="grid gap-4">
          {clients.map((client) => (
            <Card key={client.id} className="border-white/80 bg-white/88">
              <CardContent className="space-y-5 px-5 py-5">
                <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="font-heading text-3xl text-foreground">
                        {client.companyName}
                      </h2>
                      <Badge variant="secondary">Updated {formatDate(client.updatedAt)}</Badge>
                      <RecordSyncBadge entityType="clients" entityId={client.id} />
                    </div>
                    <div className="grid gap-3 text-sm text-muted-foreground md:grid-cols-2">
                      <div className="flex items-start gap-2">
                        <NotebookPen className="mt-0.5 size-4 text-primary" />
                        <span>
                          Current provider:{" "}
                          {client.currentCleaningProvider || "Not recorded"}
                        </span>
                      </div>
                      <div className="flex items-start gap-2">
                        <CircleUserRound className="mt-0.5 size-4 text-primary" />
                        <span>Referred by: {client.referredBy || "Not recorded"}</span>
                      </div>
                    </div>
                    <p className="max-w-4xl text-sm leading-7 text-muted-foreground">
                      {client.notes || "No notes added yet."}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-3 xl:justify-end">
                    <Button asChild size="lg" variant="outline">
                      <Link href={`/clients/${client.id}`}>View</Link>
                    </Button>
                    <Button asChild size="lg" variant="outline">
                      <Link href={`/clients/${client.id}/edit`}>Edit</Link>
                    </Button>
                    <DeleteConfirmation
                      title="Delete client account?"
                      description="This removes the client and any linked contacts and locations from local storage."
                      onConfirm={async () => {
                        await clientService.deleteClient(client.id);
                        toast.success("Client deleted.");
                      }}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  <Button asChild size="lg" variant="outline">
                    <Link href={`/contacts/new?clientId=${client.id}`}>
                      <CircleUserRound className="size-4" />
                      Add Contact
                    </Link>
                  </Button>
                  <Button asChild size="lg" variant="outline">
                    <Link href={`/locations/new?clientId=${client.id}`}>
                      <MapPinned className="size-4" />
                      Add Location
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
