"use client";

import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  CalendarDays,
  CheckCircle2,
  Eraser,
  Eye,
  LoaderCircle,
  Mail,
  PenSquare,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";

import { PublicProposalView } from "@/components/public/public-proposal-view";
import { SignatureCanvas } from "@/components/proposals/signature-canvas";
import { FieldError } from "@/components/shared/form-parts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ProposalPdfDocumentModel } from "@/lib/pdf/pdfTypes";
import type {
  OnboardingDetails,
  ProposalDelivery,
  Signature,
} from "@/lib/types/entities";
import {
  proposalOnboardingFormSchema,
  proposalSigningFormSchema,
  type ProposalOnboardingFormValues,
  type ProposalSigningFormValues,
} from "@/lib/validators/proposal-signing-validator";
import { formatDateTime } from "@/lib/utils/dates";

type PublicSigningState =
  | "eligible"
  | "already-signed"
  | "remote-signing-disabled"
  | "proposal-status-ineligible"
  | "version-not-current"
  | "version-locked"
  | "proposal-expired"
  | "link-inactive"
  | "snapshot-missing";

type PublicSigningReadiness = {
  isReady: boolean;
  state: PublicSigningState;
  title: string;
  description: string;
  checklist: Array<{ id: string; label: string; satisfied: boolean; detail?: string }>;
};

function onboardingDefaults(detail: OnboardingDetails | null): ProposalOnboardingFormValues {
  return {
    preferredStartDate: detail?.preferredStartDate || "",
    alarmEntryNotes: detail?.alarmEntryNotes || "",
    specialInstructions: detail?.specialInstructions || "",
  };
}

export function PublicProposalExperience({
  secureToken,
  snapshot,
  delivery,
  signingReadiness,
  latestSignature,
  latestOnboarding,
  approvalStatement,
  requireSignerEmail,
  postSignTokenBehavior,
}: {
  secureToken: string;
  snapshot: ProposalPdfDocumentModel;
  delivery: ProposalDelivery;
  signingReadiness: PublicSigningReadiness;
  latestSignature: Signature | null;
  latestOnboarding: OnboardingDetails | null;
  approvalStatement: string;
  requireSignerEmail: boolean;
  postSignTokenBehavior: "remain_viewable" | "revoke";
}) {
  const [step, setStep] = useState<"idle" | "form" | "confirm" | "success">(
    latestSignature ? "success" : "idle",
  );
  const [signError, setSignError] = useState("");
  const [signSubmitting, setSignSubmitting] = useState(false);
  const [onboardingSubmitting, setOnboardingSubmitting] = useState(false);
  const [remoteSignedAt, setRemoteSignedAt] = useState(latestSignature?.signedAt || delivery.signedAt);
  const [remoteSignerSummary, setRemoteSignerSummary] = useState<{
    signerName: string;
    signerEmail: string;
    signerTitle: string;
  } | null>(
    latestSignature
      ? {
          signerName: latestSignature.signerName,
          signerEmail: latestSignature.signerEmail,
          signerTitle: latestSignature.signerTitle,
        }
      : null,
  );
  const [savedOnboarding, setSavedOnboarding] = useState<OnboardingDetails | null>(latestOnboarding);

  const signingForm = useForm<ProposalSigningFormValues>({
    resolver: zodResolver(proposalSigningFormSchema),
    defaultValues: {
      signerName: latestSignature?.signerName || "",
      signerEmail: latestSignature?.signerEmail || delivery.recipientEmail || "",
      signerTitle: latestSignature?.signerTitle || "",
      signatureDataUrl: "",
    },
  });
  const onboardingForm = useForm<ProposalOnboardingFormValues>({
    resolver: zodResolver(proposalOnboardingFormSchema),
    defaultValues: onboardingDefaults(latestOnboarding),
  });
  const signatureValue = useWatch({
    control: signingForm.control,
    name: "signatureDataUrl",
  });

  const beginSigning = async () => {
    setSignError("");
    try {
      const response = await fetch(`/api/public-proposals/${secureToken}/signing-started`, {
        method: "POST",
        cache: "no-store",
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as
          | {
              error?: string;
            }
          | null;
        throw new Error(payload?.error || "Unable to start the signature flow.");
      }

      setStep("form");
    } catch (error) {
      setSignError(
        error instanceof Error ? error.message : "Unable to start the signature flow.",
      );
    }
  };

  const continueToConfirmation = async () => {
    setSignError("");
    const valid = await signingForm.trigger();

    if (!valid) {
      return;
    }

    if (requireSignerEmail && !signingForm.getValues("signerEmail").trim()) {
      signingForm.setError("signerEmail", {
        type: "manual",
        message: "Signer email is required for this approval.",
      });
      return;
    }

    setStep("confirm");
  };

  const submitSignature = async () => {
    const values = signingForm.getValues();

    setSignSubmitting(true);
    setSignError("");

    try {
      const response = await fetch(`/api/public-proposals/${secureToken}/sign`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(values),
      });
      const payload = (await response.json().catch(() => null)) as
        | {
            signedAt?: string;
            signerSummary?: {
              signerName: string;
              signerEmail: string;
              signerTitle: string;
            };
            tokenStatus?: "active" | "revoked" | "expired";
            error?: string;
          }
        | null;

      if (!response.ok || !payload?.signedAt || !payload.signerSummary) {
        throw new Error(payload?.error || "Unable to complete the proposal approval.");
      }

      setRemoteSignedAt(payload.signedAt);
      setRemoteSignerSummary(payload.signerSummary);
      setStep("success");

      if (payload.tokenStatus === "revoked" || postSignTokenBehavior === "revoke") {
        setSignError("This secure link will no longer accept new activity after approval.");
      }
    } catch (error) {
      setSignError(
        error instanceof Error ? error.message : "Unable to complete the proposal approval.",
      );
    } finally {
      setSignSubmitting(false);
    }
  };

  const saveOnboarding = onboardingForm.handleSubmit(async (values) => {
    setOnboardingSubmitting(true);

    try {
      const response = await fetch(`/api/public-proposals/${secureToken}/onboarding`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(values),
      });
      const payload = (await response.json().catch(() => null)) as
        | {
            detail?: OnboardingDetails;
            error?: string;
          }
        | null;

      if (!response.ok || !payload?.detail) {
        throw new Error(payload?.error || "Unable to save onboarding details.");
      }

      setSavedOnboarding(payload.detail);
    } catch (error) {
      setSignError(
        error instanceof Error ? error.message : "Unable to save onboarding details.",
      );
    } finally {
      setOnboardingSubmitting(false);
    }
  });

  const signerSummary = remoteSignerSummary;
  const signedAt = remoteSignedAt;

  return (
    <div className="space-y-6">
      <Card className="border-white/80 bg-white/92 shadow-[0_24px_80px_-46px_rgba(15,42,51,0.38)]">
        <CardContent className="grid gap-5 px-6 py-6 lg:grid-cols-[1.08fr_0.92fr] lg:px-8">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">{snapshot.proposal.proposalNumber}</Badge>
              <Badge variant="outline">{snapshot.proposal.versionLabel}</Badge>
              {snapshot.proposal.proposalLengthType ? (
                <Badge variant="outline">{snapshot.proposal.proposalLengthType}</Badge>
              ) : null}
            </div>
            <h2 className="text-2xl font-semibold text-foreground">
              {signingReadiness.title}
            </h2>
            <p className="max-w-2xl text-sm leading-7 text-muted-foreground">
              {signingReadiness.description}
            </p>
            <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
              {delivery.sentAt ? (
                <span className="inline-flex items-center gap-2">
                  <Mail className="size-4 text-primary" />
                  Sent {formatDateTime(delivery.sentAt)}
                </span>
              ) : null}
              {delivery.viewedAt ? (
                <span className="inline-flex items-center gap-2">
                  <Eye className="size-4 text-primary" />
                  Viewed {formatDateTime(delivery.viewedAt)}
                </span>
              ) : null}
              {signedAt ? (
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-emerald-600" />
                  Signed {formatDateTime(signedAt)}
                </span>
              ) : null}
            </div>
          </div>

          <div className="rounded-[1.75rem] border border-border/70 bg-background/75 p-5">
            {step === "success" || signingReadiness.state === "already-signed" ? (
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="flex size-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                    <CheckCircle2 className="size-5" />
                  </div>
                  <div>
                    <p className="font-semibold text-foreground">Proposal Approved</p>
                    <p className="text-sm text-muted-foreground">
                      M-Tex Cleaning recorded this approval successfully.
                    </p>
                  </div>
                </div>
                {signerSummary ? (
                  <div className="rounded-[1.25rem] border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
                    <p className="font-medium">
                      {signerSummary.signerName}
                      {signerSummary.signerTitle ? `, ${signerSummary.signerTitle}` : ""}
                    </p>
                    {signedAt ? <p className="mt-1">Signed {formatDateTime(signedAt)}</p> : null}
                    {signerSummary.signerEmail ? <p className="mt-1">{signerSummary.signerEmail}</p> : null}
                  </div>
                ) : null}
                {savedOnboarding ? (
                  <div className="rounded-[1.25rem] border border-border/70 bg-white p-4 text-sm text-muted-foreground">
                    <p className="font-medium text-foreground">Setup details received</p>
                    {savedOnboarding.preferredStartDate ? (
                      <p className="mt-2">
                        Preferred start: {savedOnboarding.preferredStartDate}
                      </p>
                    ) : null}
                    {savedOnboarding.alarmEntryNotes ? (
                      <p className="mt-2">{savedOnboarding.alarmEntryNotes}</p>
                    ) : null}
                    {savedOnboarding.specialInstructions ? (
                      <p className="mt-2">{savedOnboarding.specialInstructions}</p>
                    ) : null}
                  </div>
                ) : (
                  <p className="text-sm leading-6 text-muted-foreground">
                    Continue below if you want to leave preferred start notes for the M-Tex team.
                  </p>
                )}
              </div>
            ) : signingReadiness.isReady ? (
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    <ShieldCheck className="size-5" />
                  </div>
                  <div>
                    <p className="font-semibold text-foreground">Approve & Sign</p>
                    <p className="text-sm text-muted-foreground">
                      Review the full proposal below, then sign the delivered version.
                    </p>
                  </div>
                </div>
                <Button size="lg" className="w-full" onClick={() => void beginSigning()}>
                  <PenSquare className="size-4" />
                  Approve & Sign
                </Button>
                {signError ? (
                  <div className="rounded-[1.25rem] border border-destructive/25 bg-destructive/8 px-4 py-3 text-sm text-destructive">
                    {signError}
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="flex size-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
                    <TriangleAlert className="size-5" />
                  </div>
                  <div>
                    <p className="font-semibold text-foreground">Signing Unavailable</p>
                    <p className="text-sm text-muted-foreground">
                      The delivered proposal is still viewable, but approval is blocked for this link.
                    </p>
                  </div>
                </div>
                <div className="space-y-3 rounded-[1.25rem] border border-border/70 bg-white p-4">
                  {signingReadiness.checklist
                    .filter((item) => !item.satisfied)
                    .slice(0, 3)
                    .map((item) => (
                      <div key={item.id} className="text-sm">
                        <p className="font-medium text-foreground">{item.label}</p>
                        {item.detail ? (
                          <p className="mt-1 leading-6 text-muted-foreground">{item.detail}</p>
                        ) : null}
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {step === "form" ? (
        <Card className="border-white/80 bg-white/92 shadow-[0_24px_80px_-46px_rgba(15,42,51,0.38)]">
          <CardHeader className="border-b border-border/60">
            <CardTitle>Remote Approval</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-6 px-6 py-6 lg:grid-cols-[0.92fr_1.08fr] lg:px-8">
            <div className="space-y-4">
              <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-5">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                  Approval Statement
                </p>
                <p className="mt-4 text-sm leading-7 text-muted-foreground">
                  {approvalStatement}
                </p>
              </div>
              <div className="rounded-[1.5rem] border border-dashed border-border/80 bg-background/75 p-5 text-sm leading-6 text-muted-foreground">
                Draw the signature with a finger, stylus, or mouse. Submitting this form approves the exact delivered proposal version only.
              </div>
            </div>

            <div className="space-y-5">
              <div className="grid gap-5 md:grid-cols-2">
                <div className="md:col-span-2">
                  <Label htmlFor="remote-signer-name">Signer Name</Label>
                  <Input
                    id="remote-signer-name"
                    className="mt-2"
                    {...signingForm.register("signerName")}
                  />
                  <FieldError message={signingForm.formState.errors.signerName?.message} />
                </div>
                <div>
                  <Label htmlFor="remote-signer-email">
                    Signer Email {requireSignerEmail ? "" : "(Optional)"}
                  </Label>
                  <Input
                    id="remote-signer-email"
                    type="email"
                    className="mt-2"
                    {...signingForm.register("signerEmail")}
                  />
                  <FieldError message={signingForm.formState.errors.signerEmail?.message} />
                </div>
                <div>
                  <Label htmlFor="remote-signer-title">Signer Title</Label>
                  <Input
                    id="remote-signer-title"
                    className="mt-2"
                    {...signingForm.register("signerTitle")}
                  />
                </div>
              </div>

              <div className="rounded-[1.75rem] border border-border/70 bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-foreground">Signature</p>
                    <p className="text-sm text-muted-foreground">
                      Clear and redraw until the signature looks right.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                      signingForm.setValue("signatureDataUrl", "", { shouldValidate: true })
                    }
                    disabled={!signatureValue}
                  >
                    <Eraser className="size-4" />
                    Clear
                  </Button>
                </div>
                <div className="mt-4">
                  <Controller
                    control={signingForm.control}
                    name="signatureDataUrl"
                    render={({ field }) => (
                      <SignatureCanvas value={field.value} onChange={field.onChange} />
                    )}
                  />
                  <FieldError message={signingForm.formState.errors.signatureDataUrl?.message} />
                </div>
              </div>

              {signError ? (
                <div className="rounded-[1.25rem] border border-destructive/25 bg-destructive/8 px-4 py-3 text-sm text-destructive">
                  {signError}
                </div>
              ) : null}

              <div className="flex flex-wrap justify-end gap-3">
                <Button type="button" variant="outline" onClick={() => setStep("idle")}>
                  Cancel
                </Button>
                <Button type="button" onClick={() => void continueToConfirmation()}>
                  Continue
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {step === "confirm" ? (
        <Card className="border-white/80 bg-white/92 shadow-[0_24px_80px_-46px_rgba(15,42,51,0.38)]">
          <CardHeader className="border-b border-border/60">
            <CardTitle>Confirm Approval</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5 px-6 py-6 lg:px-8">
            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-[1.25rem] border border-border/70 bg-background/75 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                  Signer
                </p>
                <p className="mt-3 font-medium text-foreground">
                  {signingForm.getValues("signerName")}
                </p>
                {signingForm.getValues("signerTitle") ? (
                  <p className="mt-1 text-sm text-muted-foreground">
                    {signingForm.getValues("signerTitle")}
                  </p>
                ) : null}
              </div>
              <div className="rounded-[1.25rem] border border-border/70 bg-background/75 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                  Proposal
                </p>
                <p className="mt-3 font-medium text-foreground">
                  {snapshot.proposal.proposalNumber}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {snapshot.proposal.versionLabel}
                </p>
              </div>
              <div className="rounded-[1.25rem] border border-border/70 bg-background/75 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                  Start Date
                </p>
                <p className="mt-3 inline-flex items-center gap-2 font-medium text-foreground">
                  <CalendarDays className="size-4 text-primary" />
                  {snapshot.proposal.startDate || "TBD"}
                </p>
              </div>
            </div>

            <div className="rounded-[1.5rem] border border-border/70 bg-white p-5">
              <p className="font-semibold text-foreground">Approval Statement</p>
              <p className="mt-3 text-sm leading-7 text-muted-foreground">
                {approvalStatement}
              </p>
            </div>

            {signError ? (
              <div className="rounded-[1.25rem] border border-destructive/25 bg-destructive/8 px-4 py-3 text-sm text-destructive">
                {signError}
              </div>
            ) : null}

            <div className="flex flex-wrap justify-end gap-3">
              <Button type="button" variant="outline" onClick={() => setStep("form")} disabled={signSubmitting}>
                Back
              </Button>
              <Button type="button" onClick={() => void submitSignature()} disabled={signSubmitting}>
                {signSubmitting ? <LoaderCircle className="size-4 animate-spin" /> : <PenSquare className="size-4" />}
                {signSubmitting ? "Submitting Approval" : "Submit Approval"}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {(step === "success" || signingReadiness.state === "already-signed") && !savedOnboarding ? (
        <Card className="border-white/80 bg-white/92 shadow-[0_24px_80px_-46px_rgba(15,42,51,0.38)]">
          <CardHeader className="border-b border-border/60">
            <CardTitle>Optional Setup Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5 px-6 py-6 lg:px-8">
            <p className="max-w-3xl text-sm leading-7 text-muted-foreground">
              If helpful, leave any preferred start date, alarm entry notes, or launch instructions for the M-Tex team now.
            </p>
            <form className="space-y-5" onSubmit={saveOnboarding}>
              <div>
                <Label htmlFor="public-preferredStartDate">Preferred Start Date</Label>
                <Input
                  id="public-preferredStartDate"
                  type="date"
                  className="mt-2"
                  {...onboardingForm.register("preferredStartDate")}
                />
                <FieldError message={onboardingForm.formState.errors.preferredStartDate?.message} />
              </div>
              <div>
                <Label htmlFor="public-alarmEntryNotes">Alarm / Entry Notes</Label>
                <Textarea
                  id="public-alarmEntryNotes"
                  className="mt-2 min-h-28"
                  {...onboardingForm.register("alarmEntryNotes")}
                />
                <FieldError message={onboardingForm.formState.errors.alarmEntryNotes?.message} />
              </div>
              <div>
                <Label htmlFor="public-specialInstructions">Special Instructions</Label>
                <Textarea
                  id="public-specialInstructions"
                  className="mt-2 min-h-32"
                  {...onboardingForm.register("specialInstructions")}
                />
                <FieldError message={onboardingForm.formState.errors.specialInstructions?.message} />
              </div>
              <div className="flex justify-end">
                <Button type="submit" disabled={onboardingSubmitting}>
                  {onboardingSubmitting ? <LoaderCircle className="size-4 animate-spin" /> : null}
                  {onboardingSubmitting ? "Saving" : "Save Setup Details"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {savedOnboarding ? (
        <Card className="border-white/80 bg-white/92 shadow-[0_24px_80px_-46px_rgba(15,42,51,0.38)]">
          <CardHeader className="border-b border-border/60">
            <CardTitle>Setup Details Received</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 px-6 py-6 lg:px-8">
            {savedOnboarding.preferredStartDate ? (
              <p className="text-sm text-muted-foreground">
                Preferred start date: <span className="font-medium text-foreground">{savedOnboarding.preferredStartDate}</span>
              </p>
            ) : null}
            {savedOnboarding.alarmEntryNotes ? (
              <p className="text-sm leading-7 text-muted-foreground">{savedOnboarding.alarmEntryNotes}</p>
            ) : null}
            {savedOnboarding.specialInstructions ? (
              <p className="text-sm leading-7 text-muted-foreground">{savedOnboarding.specialInstructions}</p>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      <PublicProposalView snapshot={snapshot} />
    </div>
  );
}
