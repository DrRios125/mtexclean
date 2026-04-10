"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  BellRing,
  Building2,
  CheckCircle2,
  ClipboardList,
  Eye,
  FileText,
  MapPinned,
  Plus,
  Users,
} from "lucide-react";

import { ActivityFeed } from "@/components/shared/activity-feed";
import { ListSkeleton } from "@/components/shared/list-skeleton";
import { PageIntro } from "@/components/shared/page-intro";
import { PlaceholderCard } from "@/components/shared/placeholder-card";
import { StatCard } from "@/components/shared/stat-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/lib/auth/auth-context";
import { proposalFollowupService } from "@/lib/automation/proposalFollowupService";
import { dashboardService } from "@/lib/services/dashboard-service";
import { settingsService } from "@/lib/services/settings-service";

const quickActions = [
  {
    href: "/walkthroughs/new",
    label: "New Walkthrough",
    description: "Launch the tablet workspace for site capture, notes, and draft pricing.",
    icon: ClipboardList,
  },
  {
    href: "/proposals/new",
    label: "New Proposal",
    description: "Start a proposal draft from a walkthrough and move into scope, pricing, and terms.",
    icon: FileText,
  },
  {
    href: "/clients/new",
    label: "New Client",
    description: "Start an account profile before the walkthrough begins.",
    icon: Plus,
  },
  {
    href: "/contacts/new",
    label: "New Contact",
    description: "Capture decision-makers and site coordinators on the spot.",
    icon: Users,
  },
  {
    href: "/locations/new",
    label: "New Location",
    description: "Log service addresses and property details for site planning.",
    icon: MapPinned,
  },
];

export function DashboardScreen() {
  const { user } = useAuth();
  const dashboardData = useLiveQuery(() => dashboardService.getDashboardData(), []);
  const settings = useLiveQuery(() => settingsService.getSettings(), []);

  useEffect(() => {
    void proposalFollowupService.runAutomation().catch(() => undefined);
  }, []);

  if (!dashboardData) {
    return <ListSkeleton count={4} />;
  }

  return (
    <div className="space-y-6">
      <PageIntro
        eyebrow="Phase 6C"
        title={`Welcome back, ${user?.name ?? "team"}`}
        description={`Dexie still keeps the field workflow fast on this device, while cloud delivery, remote signing, follow-up reminders, and signed artifact history now close the proposal loop for ${settings?.companyName ?? "M-Tex Cleaning"}.`}
      />

      <Card className="border-white/80 bg-[linear-gradient(135deg,rgba(15,92,91,0.95),rgba(25,71,74,0.92),rgba(217,194,154,0.24))] text-primary-foreground">
        <CardContent className="grid gap-6 px-6 py-7 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.26em] text-primary-foreground/70">
              Field Launchpad
            </p>
            <h2 className="font-heading text-4xl leading-tight">
              Deliver, close, and hand off proposals without breaking the
              local-first field workflow.
            </h2>
            <p className="max-w-2xl text-sm leading-7 text-primary-foreground/78">
              Phase 6C adds secure proposal delivery, remote signing from branded
              public links, signed artifact preservation, and lightweight
              follow-up automation for viewed or expiring proposals.
            </p>
          </div>

          <div className="grid gap-3">
            {quickActions.map((action) => {
              const Icon = action.icon;

              return (
                <Link
                  key={action.href}
                  href={action.href}
                  className="rounded-[1.5rem] border border-white/14 bg-white/10 px-5 py-4 transition-colors hover:bg-white/16"
                >
                  <div className="flex items-start gap-4">
                    <div className="flex size-12 items-center justify-center rounded-2xl bg-white/16">
                      <Icon className="size-5" />
                    </div>
                    <div>
                      <p className="font-semibold">{action.label}</p>
                      <p className="mt-1 text-sm leading-6 text-primary-foreground/72">
                        {action.description}
                      </p>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <StatCard
          icon={Building2}
          label="Total Clients"
          value={dashboardData.totalClients}
          hint="Companies ready for walkthrough setup."
        />
        <StatCard
          icon={Users}
          label="Total Contacts"
          value={dashboardData.totalContacts}
          hint="Stakeholders and site contacts saved locally."
        />
        <StatCard
          icon={MapPinned}
          label="Total Locations"
          value={dashboardData.totalLocations}
          hint="Service sites linked to client records."
        />
        <StatCard
          icon={ClipboardList}
          label="Walkthroughs"
          value={dashboardData.totalWalkthroughs}
          hint="Draft and ready walkthroughs stored on-device."
        />
        <StatCard
          icon={FileText}
          label="Proposals"
          value={dashboardData.totalProposals}
          hint="Proposal drafts and working versions saved locally."
        />
        <StatCard
          icon={BellRing}
          label="Open Reminders"
          value={dashboardData.pendingReminders}
          hint="Follow-up items that still need attention."
        />
        <StatCard
          icon={BellRing}
          label="Expiring Soon"
          value={dashboardData.expiringProposals}
          hint="Proposals nearing expiration in the next 7 days."
        />
        <StatCard
          icon={Eye}
          label="Viewed Unsigned"
          value={dashboardData.viewedUnsignedProposals}
          hint="Delivered proposals viewed remotely but not yet signed."
        />
        <StatCard
          icon={CheckCircle2}
          label="Recently Signed"
          value={dashboardData.recentlySignedProposals}
          hint="Proposal approvals recorded in the last 7 days."
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <ActivityFeed items={dashboardData.recentActivity} />

        <div className="grid gap-4">
          <Card className="border-white/80 bg-white/88">
            <CardHeader className="border-b border-border/60">
              <CardTitle>Proposal Workspace</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 px-5 py-5">
              <p className="text-sm leading-6 text-muted-foreground">
                Resume draft proposals, manage versions, refine scope language,
                and keep reminders tied to the right account.
              </p>
              <div className="flex flex-wrap gap-3">
                <Button asChild size="lg">
                  <Link href="/proposals">Open Proposals</Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <Link href="/proposals/new">Start New</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
          <Card className="border-white/80 bg-white/88">
            <CardHeader className="border-b border-border/60">
              <CardTitle>Walkthrough Handoff</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 px-5 py-5">
              <p className="text-sm leading-6 text-muted-foreground">
                Resume field walkthroughs, tighten pricing guidance, and mark visits ready before launching a proposal.
              </p>
              <div className="flex flex-wrap gap-3">
                <Button asChild size="lg">
                  <Link href="/walkthroughs">Open Walkthroughs</Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <Link href="/walkthroughs/new">Start Walkthrough</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
          <PlaceholderCard
            icon={FileText}
            title="Close Workflow"
            description="Remote signing, signed artifact handling, and follow-up reminders are now part of the proposal workflow. Use the proposal workspace to resend the same version or issue a revised version cleanly."
          />
        </div>
      </div>
    </div>
  );
}
