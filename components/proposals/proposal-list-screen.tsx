"use client";

import Link from "next/link";
import { useDeferredValue, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { BellRing, FileText, Filter } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { ListSkeleton } from "@/components/shared/list-skeleton";
import { PageIntro } from "@/components/shared/page-intro";
import { SearchToolbar } from "@/components/shared/search-toolbar";
import { StatusBadge } from "@/components/shared/status-badge";
import { RecordSyncBadge } from "@/components/sync/record-sync-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { proposalService } from "@/lib/services/proposal-service";
import { proposalStatuses, proposalTemplateTypes } from "@/lib/utils/proposals";
import { compactAddress } from "@/lib/utils/formatters";
import { formatDate } from "@/lib/utils/dates";

const statusFilters = ["All", ...proposalStatuses] as const;
const templateFilters = ["All", ...proposalTemplateTypes] as const;
const expirationFilters = [
  { label: "All", value: "all" },
  { label: "Upcoming", value: "upcoming" },
  { label: "Expired", value: "expired" },
] as const;

export function ProposalListScreen() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<(typeof statusFilters)[number]>("All");
  const [templateType, setTemplateType] = useState<(typeof templateFilters)[number]>("All");
  const [expiration, setExpiration] = useState<(typeof expirationFilters)[number]["value"]>("all");
  const deferredSearch = useDeferredValue(search);
  const items = useLiveQuery(
    () =>
      proposalService.listProposals({
        search: deferredSearch,
        status,
        templateType,
        expiration,
      }),
    [deferredSearch, status, templateType, expiration],
  );

  if (!items) {
    return <ListSkeleton count={4} />;
  }

  return (
    <div className="space-y-6">
      <PageIntro
        eyebrow="Drafting"
        title="Proposals"
        description="Build polished proposal drafts from walkthroughs, track version history, and keep follow-up reminders tied to the right accounts."
        actions={
          <Button asChild size="lg">
            <Link href="/proposals/new">Create Proposal</Link>
          </Button>
        }
      />

      <div className="space-y-4 rounded-[1.75rem] border border-white/80 bg-white/88 p-4 shadow-[0_20px_50px_-38px_rgba(15,42,51,0.3)]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <SearchToolbar
            value={search}
            onChange={setSearch}
            placeholder="Search by proposal number, client, location, type, or price snapshot"
          />
          <div className="flex items-center gap-2 rounded-[1.25rem] border border-border/70 bg-background/75 px-3 py-2 text-sm text-muted-foreground">
            <Filter className="size-4" />
            Filters
          </div>
        </div>

        <div className="grid gap-3 xl:grid-cols-3">
          <div className="flex flex-wrap gap-2">
            {statusFilters.map((filter) => (
              <Button
                key={filter}
                type="button"
                size="sm"
                variant={status === filter ? "default" : "outline"}
                onClick={() => setStatus(filter)}
              >
                {filter}
              </Button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {templateFilters.map((filter) => (
              <Button
                key={filter}
                type="button"
                size="sm"
                variant={templateType === filter ? "default" : "outline"}
                onClick={() => setTemplateType(filter)}
              >
                {filter === "All" ? "All Types" : filter}
              </Button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {expirationFilters.map((filter) => (
              <Button
                key={filter.value}
                type="button"
                size="sm"
                variant={expiration === filter.value ? "default" : "outline"}
                onClick={() => setExpiration(filter.value)}
              >
                {filter.label}
              </Button>
            ))}
          </div>
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No proposals found"
          description="Create a proposal from a completed walkthrough to start building scope, pricing, terms, and follow-up reminders."
          actionHref="/proposals/new"
          actionLabel="Create Proposal"
        />
      ) : (
        <div className="grid gap-4">
          {items.map((item) => (
            <Card key={item.proposal.id} className="border-white/80 bg-white/88">
              <CardContent className="space-y-5 px-5 py-5">
                <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <p className="font-heading text-3xl text-foreground">
                        {item.proposal.proposalNumber}
                      </p>
                      <StatusBadge status={item.proposal.status} />
                      <RecordSyncBadge entityType="proposals" entityId={item.proposal.id} />
                      {item.currentVersion ? (
                        <Badge variant="secondary">V{item.currentVersion.versionNumber}</Badge>
                      ) : null}
                      {item.reminderCount > 0 ? (
                        <Badge variant="outline" className="gap-1">
                          <BellRing className="size-3" />
                          {item.reminderCount} reminder{item.reminderCount === 1 ? "" : "s"}
                        </Badge>
                      ) : null}
                    </div>
                    <div className="space-y-1">
                      <p className="text-lg text-foreground">
                        {item.client?.companyName ?? "Client missing"}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {compactAddress(item.location?.serviceAddress ?? "")}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
                      <span>{item.currentVersion?.templateType || "Type not set"}</span>
                      <span>
                        Expires{" "}
                        {item.currentVersion?.expirationDate
                          ? formatDate(item.currentVersion.expirationDate)
                          : "Not set"}
                      </span>
                      <span>Updated {formatDate(item.proposal.updatedAt)}</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="secondary">{item.totalSnapshot}</Badge>
                      {item.isExpired ? (
                        <Badge variant="destructive">Expired</Badge>
                      ) : item.isExpiringSoon ? (
                        <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-700">
                          Expires Soon
                        </Badge>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <Button asChild size="lg">
                      <Link href={`/proposals/${item.proposal.id}`}>Open Proposal</Link>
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
