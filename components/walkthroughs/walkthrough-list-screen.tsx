"use client";

import Link from "next/link";
import { useDeferredValue, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { ClipboardList, Filter } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { ListSkeleton } from "@/components/shared/list-skeleton";
import { PageIntro } from "@/components/shared/page-intro";
import { SearchToolbar } from "@/components/shared/search-toolbar";
import { StatusBadge } from "@/components/shared/status-badge";
import { RecordSyncBadge } from "@/components/sync/record-sync-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { walkthroughService } from "@/lib/services/walkthrough-service";
import { formatDate } from "@/lib/utils/dates";
import { formatCurrency, formatSquareFootage } from "@/lib/utils/formatters";
import { compactAddress } from "@/lib/utils/formatters";
import type { WalkthroughStatus } from "@/lib/types/entities";

const statusFilters: Array<{ label: string; value: WalkthroughStatus | "All" }> = [
  { label: "All", value: "All" },
  { label: "Draft", value: "Draft" },
  { label: "Ready", value: "Ready for Proposal" },
];

export function WalkthroughListScreen() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<WalkthroughStatus | "All">("All");
  const deferredSearch = useDeferredValue(search);
  const items = useLiveQuery(
    () => walkthroughService.listWalkthroughs({ search: deferredSearch, status }),
    [deferredSearch, status],
  );

  if (!items) {
    return <ListSkeleton count={4} />;
  }

  return (
    <div className="space-y-6">
      <PageIntro
        eyebrow="Field Work"
        title="Walkthroughs"
        description="Resume field visits quickly, keep draft pricing data local, and move finished walkthroughs toward proposal readiness."
        actions={
          <Button asChild size="lg">
            <Link href="/walkthroughs/new">New Walkthrough</Link>
          </Button>
        }
      />

      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <SearchToolbar
          value={search}
          onChange={setSearch}
          placeholder="Search by client, address, notes, or price snapshot"
        />
        <div className="flex flex-wrap items-center gap-2 rounded-[1.5rem] border border-border/70 bg-white/80 p-2">
          <div className="flex items-center gap-2 px-2 text-sm text-muted-foreground">
            <Filter className="size-4" />
            <span>Status</span>
          </div>
          {statusFilters.map((filter) => (
            <Button
              key={filter.value}
              type="button"
              size="sm"
              variant={status === filter.value ? "default" : "outline"}
              onClick={() => setStatus(filter.value)}
            >
              {filter.label}
            </Button>
          ))}
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No walkthroughs found"
          description="Start a walkthrough to capture site conditions, area notes, and internal pricing guidance."
          actionHref="/walkthroughs/new"
          actionLabel="Start Walkthrough"
        />
      ) : (
        <div className="grid gap-4">
          {items.map((item) => (
            <Card key={item.id} className="border-white/80 bg-white/88">
              <CardContent className="space-y-5 px-5 py-5">
                <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="font-heading text-3xl text-foreground">
                        {item.client?.companyName ?? "Client missing"}
                      </h2>
                      <StatusBadge status={item.status} />
                      <RecordSyncBadge entityType="walkthroughs" entityId={item.id} />
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {compactAddress(item.location?.serviceAddress ?? "")}
                    </p>
                    <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
                      <span>{item.buildingType || "Building type not captured"}</span>
                      <span>{formatSquareFootage(item.squareFootage)}</span>
                      <span>Updated {formatDate(item.updatedAt)}</span>
                    </div>
                    <div className="flex flex-wrap gap-3 text-sm">
                      <span className="rounded-full bg-secondary/55 px-3 py-1 text-secondary-foreground">
                        Price snapshot: {item.priceSummary.priceSnapshot}
                      </span>
                      {item.assistant.recommendedRangeMin !== null &&
                      item.assistant.recommendedRangeMax !== null ? (
                        <span className="rounded-full bg-background px-3 py-1 text-muted-foreground">
                          Recommended range:{" "}
                          {formatCurrency(item.assistant.recommendedRangeMin)} -{" "}
                          {formatCurrency(item.assistant.recommendedRangeMax)}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <Button asChild size="lg">
                      <Link href={`/walkthroughs/${item.id}`}>Resume</Link>
                    </Button>
                    {item.client ? (
                      <Button asChild size="lg" variant="outline">
                        <Link href={`/clients/${item.client.id}`}>View Client</Link>
                      </Button>
                    ) : null}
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
