"use client";

import Link from "next/link";
import { useDeferredValue, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { toast } from "sonner";
import { Building2, MapPinned } from "lucide-react";

import { DeleteConfirmation } from "@/components/shared/delete-confirmation";
import { EmptyState } from "@/components/shared/empty-state";
import { ListSkeleton } from "@/components/shared/list-skeleton";
import { PageIntro } from "@/components/shared/page-intro";
import { SearchToolbar } from "@/components/shared/search-toolbar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { locationService } from "@/lib/services/location-service";
import { compactAddress, formatSquareFootage } from "@/lib/utils/formatters";

export function LocationListScreen() {
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const locations = useLiveQuery(
    () => locationService.listLocations(deferredSearch),
    [deferredSearch],
  );

  if (!locations) {
    return <ListSkeleton count={4} />;
  }

  return (
    <div className="space-y-6">
      <PageIntro
        eyebrow="Sites"
        title="Locations"
        description="Each site is linked to a client record so future walkthroughs and proposals can stay organized by property."
        actions={
          <Button asChild size="lg">
            <Link href="/locations/new">New Location</Link>
          </Button>
        }
      />

      <SearchToolbar
        value={search}
        onChange={setSearch}
        placeholder="Search by address, building type, notes, or client"
      />

      {locations.length === 0 ? (
        <EmptyState
          icon={MapPinned}
          title="No locations found"
          description="Add a site or adjust the search to view saved locations."
          actionHref="/locations/new"
          actionLabel="Add Location"
        />
      ) : (
        <div className="grid gap-4">
          {locations.map((location) => (
            <Card key={location.id} className="border-white/80 bg-white/88">
              <CardContent className="space-y-4 px-5 py-5">
                <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="font-heading text-3xl text-foreground">
                        {compactAddress(location.serviceAddress)}
                      </h2>
                      {location.buildingType ? (
                        <Badge variant="secondary">{location.buildingType}</Badge>
                      ) : null}
                    </div>

                    <div className="space-y-2 text-sm text-muted-foreground">
                      <p>Billing: {compactAddress(location.billingAddress)}</p>
                      <p>{formatSquareFootage(location.squareFootage)}</p>
                      <p>{location.notes || "No location notes added yet."}</p>
                    </div>

                    <div className="inline-flex items-center gap-2 rounded-full bg-secondary/55 px-3 py-1 text-sm text-secondary-foreground">
                      <Building2 className="size-4" />
                      <span>{location.client?.companyName ?? "Client missing"}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <Button asChild size="lg" variant="outline">
                      <Link href={`/locations/${location.id}/edit`}>Edit</Link>
                    </Button>
                    {location.client ? (
                      <Button asChild size="lg" variant="outline">
                        <Link href={`/clients/${location.client.id}`}>View Client</Link>
                      </Button>
                    ) : null}
                    <DeleteConfirmation
                      title="Delete this location?"
                      description="The location will be removed from local storage."
                      onConfirm={async () => {
                        await locationService.deleteLocation(location.id);
                        toast.success("Location deleted.");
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
