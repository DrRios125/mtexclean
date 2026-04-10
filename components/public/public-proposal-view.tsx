import { ShieldCheck } from "lucide-react";

import type { ProposalPdfDocumentModel } from "@/lib/pdf/pdfTypes";
import { formatDate, formatDateTime } from "@/lib/utils/dates";
import { formatCurrency } from "@/lib/utils/formatters";

function renderTermsBlock(block: ProposalPdfDocumentModel["terms"]["blocks"][number], index: number) {
  if (block.type === "heading") {
    return (
      <h3 key={`terms-heading-${index}`} className="mt-6 text-lg font-semibold text-foreground">
        {block.text}
      </h3>
    );
  }

  if (block.type === "subheading") {
    return (
      <h4 key={`terms-subheading-${index}`} className="mt-5 text-base font-semibold text-foreground">
        {block.text}
      </h4>
    );
  }

  if (block.type === "list") {
    return (
      <ul key={`terms-list-${index}`} className="mt-3 space-y-2 pl-5 text-sm leading-7 text-muted-foreground list-disc">
        {(block.items ?? []).map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    );
  }

  return (
    <p key={`terms-paragraph-${index}`} className="mt-3 text-sm leading-7 text-muted-foreground">
      {block.text}
    </p>
  );
}

export function PublicProposalView({
  snapshot,
}: {
  snapshot: ProposalPdfDocumentModel;
}) {
  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,rgba(217,194,154,0.18),transparent_26%),linear-gradient(180deg,#f7f3eb_0%,#f7faf8_45%,#f5f8f7_100%)]">
      <div className="mx-auto max-w-6xl px-4 py-8 md:px-6 lg:px-8 lg:py-10">
        <section
          className="overflow-hidden rounded-[2rem] border border-white/80 bg-white/92 shadow-[0_30px_90px_-45px_rgba(15,42,51,0.35)]"
          style={{
            boxShadow: `0 30px 90px -45px ${snapshot.branding.primaryColor}55`,
          }}
        >
          <div
            className="relative overflow-hidden px-6 py-8 md:px-10 md:py-10"
            style={{
              background:
                `linear-gradient(135deg, ${snapshot.branding.primaryColor}, #153739)`,
            }}
          >
            {snapshot.assets.coverImageUrl ? (
              <div
                className="absolute inset-0 opacity-20"
                style={{
                  backgroundImage: `url(${snapshot.assets.coverImageUrl})`,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                }}
              />
            ) : null}
            <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-3xl text-white">
                <p className="text-xs font-semibold uppercase tracking-[0.24em] opacity-70">
                  {snapshot.branding.companyName}
                </p>
                <h1 className="mt-4 font-heading text-4xl leading-tight md:text-5xl">
                  {snapshot.proposal.title}
                </h1>
                <p className="mt-4 max-w-2xl text-sm leading-7 opacity-85 md:text-base">
                  {snapshot.branding.introNote}
                </p>
              </div>

              <div className="rounded-[1.5rem] border border-white/18 bg-white/10 p-5 text-white backdrop-blur-sm">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] opacity-75">
                  <ShieldCheck className="size-4" />
                  Secure Proposal Access
                </div>
                <div className="mt-4 space-y-2 text-sm leading-6">
                  <p>
                    Proposal <strong>{snapshot.proposal.proposalNumber}</strong>
                  </p>
                  <p>
                    Version <strong>{snapshot.proposal.versionNumber}</strong>
                  </p>
                  <p>
                    Status <strong>{snapshot.proposal.status}</strong>
                  </p>
                  <p>
                    Expires <strong>{formatDate(snapshot.proposal.expirationDate)}</strong>
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="grid gap-6 border-t border-border/60 px-6 py-6 md:px-10 md:py-8 xl:grid-cols-[1.05fr_0.95fr]">
            <div className="space-y-6">
              <section className="rounded-[1.5rem] border border-border/70 bg-background/75 p-5">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Prepared For</p>
                <h2 className="mt-3 text-2xl font-semibold text-foreground">
                  {snapshot.preparedFor.companyName}
                </h2>
                <div className="mt-3 space-y-1 text-sm leading-6 text-muted-foreground">
                  {snapshot.preparedFor.contactName ? (
                    <p>
                      {snapshot.preparedFor.contactName}
                      {snapshot.preparedFor.contactTitle
                        ? `, ${snapshot.preparedFor.contactTitle}`
                        : ""}
                    </p>
                  ) : null}
                  {snapshot.preparedFor.email ? <p>{snapshot.preparedFor.email}</p> : null}
                  {snapshot.preparedFor.phone ? <p>{snapshot.preparedFor.phone}</p> : null}
                </div>
              </section>

              <section className="rounded-[1.5rem] border border-border/70 bg-background/75 p-5">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Scope Of Work</p>
                <p className="mt-4 text-sm leading-7 text-muted-foreground">
                  {snapshot.scope.summary || "Scope summary not available."}
                </p>
                <div className="mt-5 space-y-4">
                  {snapshot.scope.sections.map((section) => (
                    <div
                      key={section.title}
                      className="rounded-[1.25rem] border border-border/70 bg-white p-4"
                    >
                      <h3 className="text-base font-semibold text-foreground">
                        {section.title}
                      </h3>
                      <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-7 text-muted-foreground">
                        {section.bullets.map((bullet) => (
                          <li key={bullet}>{bullet}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            <div className="space-y-6">
              <section className="rounded-[1.5rem] border border-border/70 bg-background/75 p-5">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Pricing</p>
                <div className="mt-4 space-y-3">
                  {snapshot.pricing.lines.map((line) => (
                    <div
                      key={`${line.label}-${line.cadence}`}
                      className="flex items-center justify-between gap-3 rounded-[1rem] border border-border/70 bg-white px-4 py-3"
                    >
                      <div>
                        <p className="font-medium text-foreground">{line.label}</p>
                        <p className="text-sm text-muted-foreground">{line.cadence}</p>
                      </div>
                      <p className="font-semibold text-foreground">
                        {formatCurrency(line.amount)}
                      </p>
                    </div>
                  ))}

                  {snapshot.pricing.addOns.length > 0 ? (
                    <div className="rounded-[1.25rem] border border-border/70 bg-white p-4">
                      <p className="font-medium text-foreground">Add-Ons</p>
                      <div className="mt-3 space-y-3">
                        {snapshot.pricing.addOns.map((line) => (
                          <div key={`${line.label}-${line.unit}`} className="flex items-start justify-between gap-3 text-sm">
                            <div>
                              <p className="text-foreground">{line.label}</p>
                              <p className="text-muted-foreground">
                                {line.quantity ?? 1} {line.unit}
                              </p>
                            </div>
                            <p className="font-medium text-foreground">
                              {formatCurrency(line.total)}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>

                <div
                  className="mt-5 rounded-[1.25rem] px-4 py-4 text-white"
                  style={{
                    background: `linear-gradient(135deg, ${snapshot.branding.primaryColor}, #173739)`,
                  }}
                >
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] opacity-80">Pricing Snapshot</p>
                  <p className="mt-3 text-2xl font-semibold">{snapshot.pricing.grandTotalLabel}</p>
                </div>
              </section>

              <section className="rounded-[1.5rem] border border-border/70 bg-background/75 p-5">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Service Details</p>
                <div className="mt-4 space-y-2 text-sm leading-7 text-muted-foreground">
                  <p>
                    <strong className="text-foreground">Frequency:</strong> {snapshot.proposal.frequencyLabel}
                  </p>
                  <p>
                    <strong className="text-foreground">Start Date:</strong> {formatDate(snapshot.proposal.startDate)}
                  </p>
                  <p>
                    <strong className="text-foreground">Expiration:</strong> {formatDate(snapshot.proposal.expirationDate)}
                  </p>
                  <p>
                    <strong className="text-foreground">Location:</strong> {snapshot.locationSummary.serviceAddress}
                  </p>
                  {snapshot.locationSummary.squareFootageLabel ? (
                    <p>
                      <strong className="text-foreground">Square Footage:</strong> {snapshot.locationSummary.squareFootageLabel}
                    </p>
                  ) : null}
                </div>
              </section>
            </div>
          </div>

          <div className="border-t border-border/60 px-6 py-6 md:px-10 md:py-8">
            <section className="rounded-[1.5rem] border border-border/70 bg-background/75 p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Terms & Conditions</p>
              <h2 className="mt-3 text-2xl font-semibold text-foreground">{snapshot.terms.title}</h2>
              <div className="mt-2">{snapshot.terms.blocks.map(renderTermsBlock)}</div>
            </section>

            <div className="mt-6 flex flex-col gap-4 rounded-[1.5rem] border border-border/70 bg-white/90 px-5 py-5 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-sm font-medium text-foreground">{snapshot.branding.footerText}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Generated {formatDateTime(snapshot.proposal.generatedAt)} from proposal {snapshot.proposal.proposalNumber}, version {snapshot.proposal.versionNumber}.
                </p>
              </div>
              <div className="text-sm text-muted-foreground">
                For questions, contact {snapshot.preparedBy.name}
                {snapshot.preparedBy.email ? ` at ${snapshot.preparedBy.email}` : ""}.
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
