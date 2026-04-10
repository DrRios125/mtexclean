"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { Building2, ClipboardList, FileText } from "lucide-react";
import { toast } from "sonner";

import { ActivityFeed } from "@/components/shared/activity-feed";
import { DeleteConfirmation } from "@/components/shared/delete-confirmation";
import { EmptyState } from "@/components/shared/empty-state";
import { ListSkeleton } from "@/components/shared/list-skeleton";
import { PageIntro } from "@/components/shared/page-intro";
import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { clientService } from "@/lib/services/client-service";
import { manualQuoteService } from "@/lib/services/manual-quote-service";
import { proposalService } from "@/lib/services/proposal-service";
import { formatDate, formatDateTime } from "@/lib/utils/dates";
import {
  compactAddress,
  formatPhone,
  formatSquareFootage,
} from "@/lib/utils/formatters";
import {
  parseWalkthroughAssistantSnapshot,
  parseWalkthroughPricingDraft,
} from "@/lib/utils/walkthrough-storage";

export function ClientDetailScreen({ clientId }: { clientId: string }) {
  const router = useRouter();
  const detail = useLiveQuery(() => clientService.getClientDetail(clientId), [clientId]);
  const proposals = useLiveQuery(() => proposalService.listProposalsByClient(clientId), [clientId]);

  if (detail === undefined || proposals === undefined) {
    return <ListSkeleton count={3} />;
  }

  if (!detail) {
    return (
      <EmptyState
        icon={Building2}
        title="Client not found"
        description="This record is not available on the device anymore."
        actionHref="/clients"
        actionLabel="Back to Clients"
      />
    );
  }

  const singleLocation = detail.locations.length === 1 ? detail.locations[0] : null;
  const newWalkthroughHref = singleLocation
    ? `/walkthroughs/new?clientId=${detail.client.id}&locationId=${singleLocation.id}`
    : `/walkthroughs/new?clientId=${detail.client.id}`;
  const newProposalHref = `/proposals/new?clientId=${detail.client.id}`;

  return (
    <div className="space-y-6">
      <PageIntro
        eyebrow="Client Detail"
        title={detail.client.companyName}
        description="Use this account page as the working hub for contacts, locations, walkthroughs, and active proposal drafts."
        actions={
          <>
            <Button asChild size="lg">
              <Link href={newWalkthroughHref}>Start Walkthrough</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href={`/contacts/new?clientId=${detail.client.id}`}>Add Contact</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href={`/locations/new?clientId=${detail.client.id}`}>Add Location</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href={`/clients/${detail.client.id}/edit`}>Edit Client</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href={newProposalHref}>Create Proposal</Link>
            </Button>
          </>
        }
      />

      <Card className="border-white/80 bg-white/88">
        <CardHeader className="border-b border-border/60">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <CardTitle>Company Overview</CardTitle>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Stored account context feeds the walkthrough workspace and keeps
                quote-building tied to the right contacts and locations.
              </p>
            </div>
            <DeleteConfirmation
              title="Delete this client?"
              description="This removes the account and all linked contacts, locations, walkthroughs, and proposals from local storage."
              onConfirm={async () => {
                await clientService.deleteClient(detail.client.id);
                toast.success("Client deleted.");
                router.replace("/clients");
              }}
            />
          </div>
        </CardHeader>
        <CardContent className="grid gap-5 px-5 py-5 md:grid-cols-2">
          <div className="rounded-[1.5rem] border border-border/70 bg-background/70 p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
              Current Provider
            </p>
            <p className="mt-3 text-lg text-foreground">
              {detail.client.currentCleaningProvider || "Not recorded"}
            </p>
          </div>
          <div className="rounded-[1.5rem] border border-border/70 bg-background/70 p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
              Referred By
            </p>
            <p className="mt-3 text-lg text-foreground">
              {detail.client.referredBy || "Not recorded"}
            </p>
          </div>
          <div className="rounded-[1.5rem] border border-border/70 bg-background/70 p-4 md:col-span-2">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
              Notes
            </p>
            <p className="mt-3 text-sm leading-7 text-muted-foreground">
              {detail.client.notes || "No account notes added yet."}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card className="border-white/80 bg-white/88">
        <CardHeader className="border-b border-border/60">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <CardTitle>Walkthrough Timeline</CardTitle>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Resume draft inspections, review ready items, and start new site work
                directly from the account record.
              </p>
            </div>
            <Button asChild size="lg">
              <Link href={newWalkthroughHref}>Start Walkthrough</Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent className="px-5 py-5">
          {detail.walkthroughs.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="No walkthroughs started"
              description="Start the first walkthrough for this client to capture building conditions, pricing notes, and readiness for proposal."
              actionHref={newWalkthroughHref}
              actionLabel="Start Walkthrough"
            />
          ) : (
            <div className="relative ml-2 border-l border-border/70 pl-6">
              {detail.walkthroughs.map((walkthrough) => {
                const location = detail.locations.find(
                  (item) => item.id === walkthrough.locationId,
                );
                const assistant = parseWalkthroughAssistantSnapshot(walkthrough);
                const pricingDraft = parseWalkthroughPricingDraft(walkthrough);
                const priceSummary = manualQuoteService.buildSummary(
                  pricingDraft,
                  assistant,
                );

                return (
                  <div key={walkthrough.id} className="relative pb-6 last:pb-0">
                    <span className="absolute top-2 -left-[1.95rem] size-3 rounded-full bg-primary shadow-[0_0_0_6px_rgba(255,255,255,0.95)]" />
                    <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
                      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                        <div className="space-y-3">
                          <div className="flex flex-wrap items-center gap-3">
                            <p className="font-medium text-foreground">
                              {compactAddress(location?.serviceAddress ?? "")}
                            </p>
                            <StatusBadge status={walkthrough.status} />
                            {walkthrough.conditionOverall ? (
                              <Badge variant="secondary">
                                {walkthrough.conditionOverall}
                              </Badge>
                            ) : null}
                          </div>
                          <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
                            <span>
                              {walkthrough.buildingType ||
                                location?.buildingType ||
                                "Building type not captured"}
                            </span>
                            <span>{formatSquareFootage(walkthrough.squareFootage)}</span>
                            <span>
                              {walkthrough.frequencyType === "Custom"
                                ? walkthrough.frequencyCustom || "Custom frequency"
                                : walkthrough.frequencyType || "Frequency not set"}
                            </span>
                          </div>
                          <p className="text-sm leading-6 text-muted-foreground">
                            {walkthrough.clientFacingNotes ||
                              walkthrough.generalNotes ||
                              "No walkthrough notes added yet."}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            <Badge variant="secondary">
                              {priceSummary.priceSnapshot}
                            </Badge>
                            {assistant.recommendedRangeMin !== null &&
                            assistant.recommendedRangeMax !== null ? (
                              <Badge variant="outline">
                                {assistant.recommendedRangeMin.toLocaleString("en-US", {
                                  style: "currency",
                                  currency: "USD",
                                  maximumFractionDigits: 0,
                                })}{" "}
                                -{" "}
                                {assistant.recommendedRangeMax.toLocaleString("en-US", {
                                  style: "currency",
                                  currency: "USD",
                                  maximumFractionDigits: 0,
                                })}
                              </Badge>
                            ) : null}
                          </div>
                        </div>

                        <div className="flex flex-col items-start gap-3 xl:items-end">
                          <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                            Updated {formatDateTime(walkthrough.updatedAt)}
                          </p>
                          <Button asChild size="sm">
                            <Link href={`/walkthroughs/${walkthrough.id}`}>Open Walkthrough</Link>
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="border-white/80 bg-white/88">
        <CardHeader className="border-b border-border/60">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <CardTitle>Proposal Timeline</CardTitle>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Track proposal drafts, version history, expiration dates, and follow-up load from the client record.
              </p>
            </div>
            <Button asChild size="lg">
              <Link href={newProposalHref}>Create Proposal</Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent className="px-5 py-5">
          {proposals.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No proposals started"
              description="Create the first proposal draft from a walkthrough to begin scope refinement, versioning, and reminders."
              actionHref={newProposalHref}
              actionLabel="Create Proposal"
            />
          ) : (
            <div className="relative ml-2 border-l border-border/70 pl-6">
              {proposals.map((item) => (
                <div key={item.proposal.id} className="relative pb-6 last:pb-0">
                  <span className="absolute top-2 -left-[1.95rem] size-3 rounded-full bg-primary shadow-[0_0_0_6px_rgba(255,255,255,0.95)]" />
                  <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
                    <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center gap-3">
                          <p className="font-medium text-foreground">{item.proposal.proposalNumber}</p>
                          <StatusBadge status={item.proposal.status} />
                          {item.currentVersion ? (
                            <Badge variant="secondary">V{item.currentVersion.versionNumber}</Badge>
                          ) : null}
                          {item.reminderCount > 0 ? (
                            <Badge variant="outline">
                              {item.reminderCount} reminder{item.reminderCount === 1 ? "" : "s"}
                            </Badge>
                          ) : null}
                        </div>
                        <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
                          <span>{compactAddress(item.location?.serviceAddress ?? "")}</span>
                          <span>{item.currentVersion?.templateType || "Type not set"}</span>
                          <span>
                            Expires{" "}
                            {item.currentVersion?.expirationDate
                              ? formatDate(item.currentVersion.expirationDate)
                              : "Not set"}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Badge variant="secondary">{item.totalSnapshot}</Badge>
                        </div>
                      </div>

                      <div className="flex flex-col items-start gap-3 xl:items-end">
                        <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                          Updated {formatDateTime(item.proposal.updatedAt)}
                        </p>
                        <Button asChild size="sm">
                          <Link href={`/proposals/${item.proposal.id}`}>Open Proposal</Link>
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="border-white/80 bg-white/88">
          <CardHeader className="border-b border-border/60">
            <div className="flex items-center justify-between gap-3">
              <CardTitle>Related Contacts</CardTitle>
              <Button asChild size="lg" variant="outline">
                <Link href={`/contacts/new?clientId=${detail.client.id}`}>Add Contact</Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 px-5 py-5">
            {detail.contacts.length === 0 ? (
              <p className="text-sm leading-6 text-muted-foreground">
                No contacts linked yet.
              </p>
            ) : (
              detail.contacts.map((contact) => (
                <div
                  key={contact.id}
                  className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4"
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <p className="font-medium text-foreground">{contact.name}</p>
                    {contact.isPrimary ? <Badge>Primary</Badge> : null}
                  </div>
                  <div className="mt-2 space-y-1 text-sm text-muted-foreground">
                    <p>{contact.title || "Title not recorded"}</p>
                    <p>{contact.phone ? formatPhone(contact.phone) : "Phone not recorded"}</p>
                    <p>{contact.email || "Email not recorded"}</p>
                  </div>
                  <Button asChild size="sm" variant="outline" className="mt-4">
                    <Link href={`/contacts/${contact.id}/edit`}>Edit Contact</Link>
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="border-white/80 bg-white/88">
          <CardHeader className="border-b border-border/60">
            <div className="flex items-center justify-between gap-3">
              <CardTitle>Related Locations</CardTitle>
              <Button asChild size="lg" variant="outline">
                <Link href={`/locations/new?clientId=${detail.client.id}`}>
                  Add Location
                </Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 px-5 py-5">
            {detail.locations.length === 0 ? (
              <p className="text-sm leading-6 text-muted-foreground">
                No locations linked yet.
              </p>
            ) : (
              detail.locations.map((location) => (
                <div
                  key={location.id}
                  className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4"
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <p className="font-medium text-foreground">
                      {compactAddress(location.serviceAddress)}
                    </p>
                    {location.buildingType ? (
                      <Badge variant="secondary">{location.buildingType}</Badge>
                    ) : null}
                  </div>
                  <div className="mt-2 space-y-1 text-sm text-muted-foreground">
                    <p>Billing: {compactAddress(location.billingAddress)}</p>
                    <p>{formatSquareFootage(location.squareFootage)}</p>
                    <p>{location.notes || "No location notes added yet."}</p>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/locations/${location.id}/edit`}>Edit Location</Link>
                    </Button>
                    <Button asChild size="sm">
                      <Link
                        href={`/walkthroughs/new?clientId=${detail.client.id}&locationId=${location.id}`}
                      >
                        New Walkthrough
                      </Link>
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <ActivityFeed items={detail.recentActivity} title="Recent Client Activity" />
    </div>
  );
}
