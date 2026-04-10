"use client";

import { useEffect } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Eraser, LoaderCircle, PenSquare } from "lucide-react";

import { FieldError } from "@/components/shared/form-parts";
import { SignatureCanvas } from "@/components/proposals/signature-canvas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatCurrency } from "@/lib/utils/formatters";
import { proposalSigningFormSchema, type ProposalSigningFormValues } from "@/lib/validators/proposal-signing-validator";

export function ProposalSigningDialog({
  open,
  onOpenChange,
  proposalNumber,
  clientName,
  versionNumber,
  proposalLengthType,
  pricingSnapshot,
  approvalStatement,
  signerNameDefault,
  signerEmailDefault,
  isSubmitting,
  onClearSignature,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  proposalNumber: string;
  clientName: string;
  versionNumber: number;
  proposalLengthType: string;
  pricingSnapshot: {
    monthlyTotal: number;
    oneTimeTotal: number;
  };
  approvalStatement: string;
  signerNameDefault: string;
  signerEmailDefault: string;
  isSubmitting: boolean;
  onClearSignature: () => void;
  onSubmit: (values: ProposalSigningFormValues) => Promise<void>;
}) {
  const form = useForm<ProposalSigningFormValues>({
    resolver: zodResolver(proposalSigningFormSchema),
    defaultValues: {
      signerName: signerNameDefault,
      signerEmail: signerEmailDefault,
      signerTitle: "",
      signatureDataUrl: "",
    },
  });

  useEffect(() => {
    if (open) {
      form.reset({
        signerName: signerNameDefault,
        signerEmail: signerEmailDefault,
        signerTitle: "",
        signatureDataUrl: "",
      });
    }
  }, [form, open, signerEmailDefault, signerNameDefault]);

  const signatureValue = useWatch({
    control: form.control,
    name: "signatureDataUrl",
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>Sign On iPad</DialogTitle>
          <DialogDescription>
            Capture the client approval directly on the tablet and lock this exact proposal version as the signed record.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="space-y-4">
            <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">{proposalNumber}</Badge>
                <Badge variant="outline">V{versionNumber}</Badge>
                {proposalLengthType ? <Badge variant="outline">{proposalLengthType}</Badge> : null}
              </div>
              <p className="mt-4 text-xl font-semibold text-foreground">{clientName}</p>
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                <div className="rounded-[1rem] border border-border/70 bg-white px-4 py-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Recurring</p>
                  <p className="mt-2 text-lg text-foreground">{formatCurrency(pricingSnapshot.monthlyTotal)}</p>
                </div>
                <div className="rounded-[1rem] border border-border/70 bg-white px-4 py-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">One-Time</p>
                  <p className="mt-2 text-lg text-foreground">{formatCurrency(pricingSnapshot.oneTimeTotal)}</p>
                </div>
              </div>
            </div>

            <div className="rounded-[1.5rem] border border-border/70 bg-white p-5">
              <div className="flex items-center gap-3">
                <div className="flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <CheckCircle2 className="size-5" />
                </div>
                <div>
                  <p className="font-semibold text-foreground">Approval Statement</p>
                  <p className="text-sm text-muted-foreground">This same statement is embedded into the signed PDF.</p>
                </div>
              </div>
              <p className="mt-4 text-sm leading-7 text-muted-foreground">{approvalStatement}</p>
            </div>

            <div className="rounded-[1.5rem] border border-dashed border-border/80 bg-background/75 p-5 text-sm leading-6 text-muted-foreground">
              Signer email stays optional in this phase, but recording it improves the signed artifact trail and future delivery handoff.
            </div>
          </div>

          <form
            className="space-y-5"
            onSubmit={form.handleSubmit(async (values) => {
              await onSubmit(values);
            })}
          >
            <div className="grid gap-5 md:grid-cols-2">
              <div className="md:col-span-2">
                <Label htmlFor="signerName">Signer Name</Label>
                <Input id="signerName" className="mt-2" {...form.register("signerName")} />
                <FieldError message={form.formState.errors.signerName?.message} />
              </div>
              <div>
                <Label htmlFor="signerEmail">Signer Email</Label>
                <Input id="signerEmail" className="mt-2" type="email" {...form.register("signerEmail")} />
                <FieldError message={form.formState.errors.signerEmail?.message} />
              </div>
              <div>
                <Label htmlFor="signerTitle">Signer Title</Label>
                <Input id="signerTitle" className="mt-2" {...form.register("signerTitle")} />
              </div>
            </div>

            <div className="rounded-[1.75rem] border border-border/70 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-foreground">Client Signature</p>
                  <p className="text-sm text-muted-foreground">Use a finger or stylus. The canvas is optimized for the iPad signing handoff.</p>
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      form.setValue("signatureDataUrl", "", { shouldValidate: true });
                      onClearSignature();
                    }}
                    disabled={isSubmitting || !signatureValue}
                  >
                    <Eraser className="size-4" />
                    Clear Signature
                  </Button>
                </div>
              </div>

              <div className="mt-4">
                <Controller
                  control={form.control}
                  name="signatureDataUrl"
                  render={({ field }) => (
                    <SignatureCanvas
                      value={field.value}
                      onChange={field.onChange}
                      disabled={isSubmitting}
                    />
                  )}
                />
                <FieldError message={form.formState.errors.signatureDataUrl?.message} />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? <LoaderCircle className="size-4 animate-spin" /> : <PenSquare className="size-4" />}
                {isSubmitting ? "Saving Signature" : "Save Signature & Approve"}
              </Button>
            </DialogFooter>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
