import Link from "next/link";

import { PublicProposalExperience } from "@/components/public/public-proposal-experience";
import { PublicProposalViewTracker } from "@/components/public/public-proposal-view-tracker";
import { Button } from "@/components/ui/button";
import { publicProposalAccessService } from "@/lib/services/publicProposalAccessService";

function ProposalAccessFallback({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,rgba(217,194,154,0.18),transparent_26%),linear-gradient(180deg,#f7f3eb_0%,#f7faf8_45%,#f5f8f7_100%)] px-4 py-10">
      <div className="mx-auto max-w-2xl rounded-[2rem] border border-white/80 bg-white/92 p-8 text-center shadow-[0_30px_90px_-45px_rgba(15,42,51,0.35)]">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-muted-foreground">
          M-Tex Cleaning
        </p>
        <h1 className="mt-4 font-heading text-4xl text-foreground">{title}</h1>
        <p className="mt-4 text-sm leading-7 text-muted-foreground">{description}</p>
        <div className="mt-8">
          <Button asChild size="lg">
            <Link href="/">Return To M-Tex</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

export default async function PublicProposalPage({
  params,
}: {
  params: Promise<{ secureToken: string }>;
}) {
  const { secureToken } = await params;
  const access = await publicProposalAccessService.resolvePageState(secureToken);

  if (access.status === "invalid") {
    return (
      <ProposalAccessFallback
        title="Proposal Link Unavailable"
        description="This proposal link could not be verified. Contact M-Tex Cleaning for a current delivery link."
      />
    );
  }

  if (access.status === "revoked") {
    return (
      <ProposalAccessFallback
        title="Proposal Link Revoked"
        description="This secure proposal link has been revoked. Contact M-Tex Cleaning if you need a current version."
      />
    );
  }

  if (access.status === "expired") {
    return (
      <ProposalAccessFallback
        title="Proposal Link Expired"
        description="This secure proposal link has expired. Contact M-Tex Cleaning for an updated proposal delivery."
      />
    );
  }

  if (access.status !== "available") {
    return (
      <ProposalAccessFallback
        title="Proposal Link Unavailable"
        description="This proposal link is unavailable right now. Contact M-Tex Cleaning for assistance."
      />
    );
  }

  return (
    <>
      <PublicProposalViewTracker secureToken={secureToken} />
      <PublicProposalExperience
        secureToken={secureToken}
        snapshot={access.snapshot}
        delivery={access.delivery}
        signingReadiness={access.signingReadiness}
        latestSignature={access.latestSignature}
        latestOnboarding={access.latestOnboarding}
        approvalStatement={access.signatureSettings.approvalStatement}
        requireSignerEmail={access.signatureSettings.requireSignerEmail}
        postSignTokenBehavior={access.signatureSettings.postSignTokenBehavior}
      />
    </>
  );
}
