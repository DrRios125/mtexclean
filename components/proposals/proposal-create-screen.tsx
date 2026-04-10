"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDeferredValue, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { AlertTriangle, ClipboardList, FileText } from "lucide-react";
import { toast } from "sonner";

import { EmptyState } from "@/components/shared/empty-state";
import { ListSkeleton } from "@/components/shared/list-skeleton";
import { PageIntro } from "@/components/shared/page-intro";
import { SearchToolbar } from "@/components/shared/search-toolbar";
import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { proposalService } from "@/lib/services/proposal-service";
import { walkthroughService } from "@/lib/services/walkthrough-service";
import { compactAddress, formatCurrency } from "@/lib/utils/formatters";

export function ProposalCreateScreen({
  initialWalkthroughId,
  initialClientId,
}: {
  initialWalkthroughId?: string;
  initialClientId?: string;
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const walkthroughs = useLiveQuery(
    () => walkthroughService.listWalkthroughs({ search: deferredSearch, status: "All" }),
    [deferredSearch],
  );
  const [selectedWalkthroughId, setSelectedWalkthroughId] = useState(
    initialWalkthroughId ?? "",
  );

  const items = useMemo(() => {
    return (walkthroughs ?? []).filter((item) => {
      return !initialClientId || item.client?.id === initialClientId;
    });
  }, [initialClientId, walkthroughs]);
  const selected = items.find((item) => item.id === selectedWalkthroughId) ?? null;

  if (!walkthroughs) {
    return <ListSkeleton count={4} />;
  }

  return (
    <div className="space-y-6">
      <PageIntro
        eyebrow="Proposal Drafting"
        title="Create Proposal"
        description="Choose the walkthrough that should become the proposal draft. M-Tex will carry forward linked client, location, scope source data, and pricing inputs into version 1."
        actions={
          <Button asChild size="lg" variant="outline">
            <Link href="/proposals">Back to Proposals</Link>
          </Button>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
        <Card className="border-white/80 bg-white/88">
          <CardHeader className="border-b border-border/60">
            <CardTitle>Select a Walkthrough</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 px-5 py-5">
            <SearchToolbar
              value={search}
              onChange={setSearch}
              placeholder="Search by client, address, or notes"
            />

            {items.length === 0 ? (
              <EmptyState
                icon={ClipboardList}
                title="No walkthroughs available"
                description="Create or finish a walkthrough before starting a proposal draft."
                actionHref="/walkthroughs/new"
                actionLabel="Start Walkthrough"
              />
            ) : (
              <div className="space-y-3">
                {items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`w-full rounded-[1.5rem] border p-4 text-left transition-all ${
                      selectedWalkthroughId === item.id
                        ? "border-primary bg-primary/5 shadow-lg shadow-primary/10"
                        : "border-border/70 bg-background/75 hover:bg-white"
                    }`}
                    onClick={() => setSelectedWalkthroughId(item.id)}
                  >
                    <div className="flex flex-wrap items-center gap-3">
                      <p className="font-medium text-foreground">
                        {item.client?.companyName ?? "Client missing"}
                      </p>
                      <StatusBadge status={item.status} />
                      {item.proposalDraftId ? (
                        <Badge variant="outline">Existing Proposal</Badge>
                      ) : null}
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">
                      {compactAddress(item.location?.serviceAddress ?? "")}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2 text-sm">
                      <Badge variant="secondary">{item.priceSummary.priceSnapshot}</Badge>
                      {item.assistant.recommendedRangeMin !== null &&
                      item.assistant.recommendedRangeMax !== null ? (
                        <Badge variant="outline">
                          {formatCurrency(item.assistant.recommendedRangeMin)} -{" "}
                          {formatCurrency(item.assistant.recommendedRangeMax)}
                        </Badge>
                      ) : null}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-white/80 bg-white/88">
          <CardHeader className="border-b border-border/60">
            <CardTitle>Proposal Launch Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5 px-5 py-5">
            {selected ? (
              <>
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <p className="font-heading text-3xl text-foreground">
                      {selected.client?.companyName ?? "Client missing"}
                    </p>
                    <StatusBadge status={selected.status} />
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {compactAddress(selected.location?.serviceAddress ?? "")}
                  </p>
                  <p className="text-sm leading-6 text-muted-foreground">
                    This proposal will initialize as version 1, carry over the walkthrough pricing draft, and generate the first editable scope summary from the site capture.
                  </p>
                </div>

                {selected.status !== "Ready for Proposal" ? (
                  <div className="rounded-[1.5rem] border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                    <div className="flex items-start gap-3">
                      <AlertTriangle className="mt-0.5 size-4" />
                      <p>
                        This walkthrough is not marked ready for proposal yet. You can still create a draft, but the app will ask for confirmation first.
                      </p>
                    </div>
                  </div>
                ) : null}

                {selected.proposalDraftId ? (
                  <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
                    <p className="font-medium text-foreground">
                      A proposal is already linked to this walkthrough.
                    </p>
                    <Button asChild size="lg" className="mt-4">
                      <Link href={`/proposals/${selected.proposalDraftId}`}>
                        Open Existing Proposal
                      </Link>
                    </Button>
                  </div>
                ) : (
                  <Button
                    size="lg"
                    onClick={async () => {
                      const shouldContinue =
                        selected.status === "Ready for Proposal" ||
                        window.confirm(
                          "This walkthrough is not marked ready for proposal. Create the proposal draft anyway?",
                        );

                      if (!shouldContinue) {
                        return;
                      }

                      try {
                        const result = await proposalService.createProposalFromWalkthrough({
                          walkthroughId: selected.id,
                          force: selected.status !== "Ready for Proposal",
                        });

                        toast.success(
                          result.created
                            ? "Proposal draft created."
                            : "Opening the existing linked proposal.",
                        );
                        router.replace(`/proposals/${result.proposal.id}`);
                      } catch (error) {
                        toast.error(
                          error instanceof Error
                            ? error.message
                            : "Unable to create the proposal.",
                        );
                      }
                    }}
                  >
                    <FileText className="size-4" />
                    Create Proposal Draft
                  </Button>
                )}
              </>
            ) : (
              <EmptyState
                icon={FileText}
                title="Choose a walkthrough"
                description="Select a walkthrough from the list to initialize proposal version 1."
              />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
