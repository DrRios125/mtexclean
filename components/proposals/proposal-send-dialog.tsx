"use client";

import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle, Mail, Paperclip, Send, ShieldCheck } from "lucide-react";

import { FieldError } from "@/components/shared/form-parts";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { emailTemplateService } from "@/lib/email/emailTemplateService";
import type {
  Contact,
  Proposal,
  ProposalDeliveryMode,
  ProposalVersion,
} from "@/lib/types/entities";
import { proposalDeliveryFormSchema, type ProposalDeliveryFormValues } from "@/lib/validators/proposal-delivery-validator";

const deliveryModeOptions: Array<{
  value: ProposalDeliveryMode;
  label: string;
  description: string;
  icon: typeof Paperclip;
}> = [
  {
    value: "attachment_and_link",
    label: "Attachment + Secure Link",
    description: "Send the branded PDF and a secure remote review page together.",
    icon: Send,
  },
  {
    value: "attachment_only",
    label: "PDF Attachment Only",
    description: "Send only the branded PDF attachment.",
    icon: Paperclip,
  },
  {
    value: "secure_link_only",
    label: "Secure Link Only",
    description: "Send a branded email with a protected proposal page link.",
    icon: ShieldCheck,
  },
];

function buildDefaults(params: {
  proposal: Proposal;
  version: ProposalVersion;
  clientName: string;
  senderDisplayName: string;
  defaultDeliveryMode: ProposalDeliveryMode;
  priorDeliveryCount: number;
  contacts: Contact[];
}) {
  const templateKind = emailTemplateService.resolveTemplateKind({
    versionNumber: params.version.versionNumber,
    priorDeliveryCount: params.priorDeliveryCount,
  });
  const defaultDeliveryMode = params.defaultDeliveryMode;
  const includesAttachment =
    defaultDeliveryMode === "attachment_only" ||
    defaultDeliveryMode === "attachment_and_link";
  const includesSecureLink =
    defaultDeliveryMode === "secure_link_only" ||
    defaultDeliveryMode === "attachment_and_link";
  const primaryRecipient =
    params.contacts.find((contact) => contact.isPrimary && contact.email.trim()) ??
    params.contacts.find((contact) => contact.email.trim()) ??
    null;

  return {
    recipientEmail: primaryRecipient?.email ?? "",
    deliveryMode: defaultDeliveryMode,
    subject: emailTemplateService.buildDefaultSubject({
      templateKind,
      proposalNumber: params.proposal.proposalNumber,
      versionNumber: params.version.versionNumber,
    }),
    body: emailTemplateService.buildDefaultBody({
      templateKind,
      clientCompanyName: params.clientName || "your team",
      senderDisplayName: params.senderDisplayName,
      includesAttachment,
      includesSecureLink,
    }),
  } satisfies ProposalDeliveryFormValues;
}

export function ProposalSendDialog({
  open,
  onOpenChange,
  intentLabel,
  proposal,
  version,
  contacts,
  clientName,
  senderDisplayName,
  defaultDeliveryMode,
  priorDeliveryCount,
  prefillValues,
  getReadinessChecklist,
  isSubmitting,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  intentLabel: string;
  proposal: Proposal;
  version: ProposalVersion;
  contacts: Contact[];
  clientName: string;
  senderDisplayName: string;
  defaultDeliveryMode: ProposalDeliveryMode;
  priorDeliveryCount: number;
  prefillValues?: Partial<ProposalDeliveryFormValues> | null;
  getReadinessChecklist: (
    values: ProposalDeliveryFormValues,
  ) => Array<{ id: string; label: string; satisfied: boolean; detail?: string }>;
  isSubmitting: boolean;
  onSubmit: (values: ProposalDeliveryFormValues) => void;
}) {
  const initialValues = {
    ...buildDefaults({
      proposal,
      version,
      contacts,
      clientName,
      senderDisplayName,
      defaultDeliveryMode,
      priorDeliveryCount,
    }),
    ...prefillValues,
  };
  const form = useForm<ProposalDeliveryFormValues>({
    resolver: zodResolver(proposalDeliveryFormSchema),
    defaultValues: initialValues,
  });
  const watchedValues = useWatch({
    control: form.control,
    defaultValue: initialValues,
  }) as ProposalDeliveryFormValues;
  const deliveryMode = useWatch({
    control: form.control,
    name: "deliveryMode",
    defaultValue: initialValues.deliveryMode,
  });
  const readinessChecklist = getReadinessChecklist(watchedValues);
  const canSend = readinessChecklist.every((item) => item.satisfied);

  useEffect(() => {
    if (!open) {
      return;
    }

    form.reset(
      {
        ...buildDefaults({
          proposal,
          version,
          contacts,
          clientName,
          senderDisplayName,
          defaultDeliveryMode,
          priorDeliveryCount,
        }),
        ...prefillValues,
      },
    );
  }, [
    clientName,
    contacts,
    defaultDeliveryMode,
    form,
    open,
    prefillValues,
    priorDeliveryCount,
    proposal,
    senderDisplayName,
    version,
  ]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-5xl overflow-y-auto rounded-[2rem] p-0">
        <DialogHeader className="border-b border-border/60 px-6 py-5">
          <DialogTitle>{intentLabel}</DialogTitle>
          <DialogDescription>
            {intentLabel === "Resend Same Version"
              ? "Confirm the delivered version details, then resend this same proposal version through the configured mail provider."
              : intentLabel === "Send Revised Version"
                ? "Confirm the revised version, choose a delivery mode, and send the updated proposal through the configured mail provider."
                : "Confirm the exact version, choose a delivery mode, and send the branded proposal through the configured mail provider."}
          </DialogDescription>
        </DialogHeader>

        <form
          className="space-y-6 px-6 py-6"
          onSubmit={form.handleSubmit((values) => onSubmit(values))}
        >
          <div className="grid gap-4 xl:grid-cols-4">
            <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Proposal</p>
              <p className="mt-3 text-lg text-foreground">{proposal.proposalNumber}</p>
            </div>
            <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Version</p>
              <p className="mt-3 text-lg text-foreground">V{version.versionNumber}</p>
            </div>
            <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Format</p>
              <p className="mt-3 text-lg text-foreground">{version.proposalLengthType || "Not set"}</p>
            </div>
            <div className="rounded-[1.5rem] border border-border/70 bg-background/75 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Client</p>
              <p className="mt-3 text-lg text-foreground">{clientName || "Client missing"}</p>
            </div>
          </div>

          <div className="grid gap-6 xl:grid-cols-[1.04fr_0.96fr]">
            <div className="space-y-6">
              <div>
                <Label>Delivery Mode</Label>
                <div className="mt-3 grid gap-3">
                  {deliveryModeOptions.map((option) => {
                    const Icon = option.icon;
                    const active = deliveryMode === option.value;

                    return (
                      <button
                        key={option.value}
                        type="button"
                        className={`rounded-[1.5rem] border px-4 py-4 text-left transition ${
                          active
                            ? "border-primary bg-primary/8 shadow-[0_18px_45px_-32px_rgba(15,92,91,0.45)]"
                            : "border-border/70 bg-background/75"
                        }`}
                        onClick={() => form.setValue("deliveryMode", option.value, { shouldDirty: true })}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="font-medium text-foreground">{option.label}</p>
                            <p className="mt-2 text-sm leading-6 text-muted-foreground">
                              {option.description}
                            </p>
                          </div>
                          <Icon className="mt-1 size-5 text-primary" />
                        </div>
                      </button>
                    );
                  })}
                </div>
                <FieldError message={form.formState.errors.deliveryMode?.message} />
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <Label htmlFor="recipientPreset">Recipient From Contacts</Label>
                  <Select
                    onValueChange={(value) =>
                      form.setValue("recipientEmail", String(value), {
                        shouldDirty: true,
                        shouldValidate: true,
                      })
                    }
                  >
                    <SelectTrigger id="recipientPreset" className="mt-2">
                      <SelectValue placeholder="Choose a saved contact" />
                    </SelectTrigger>
                    <SelectContent>
                      {contacts
                        .filter((contact) => contact.email.trim())
                        .map((contact) => (
                          <SelectItem key={contact.id} value={contact.email}>
                            {contact.name} {contact.title ? `• ${contact.title}` : ""} • {contact.email}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="recipientEmail">Recipient Email</Label>
                  <Input
                    id="recipientEmail"
                    type="email"
                    className="mt-2"
                    placeholder="client@example.com"
                    {...form.register("recipientEmail")}
                  />
                  <FieldError message={form.formState.errors.recipientEmail?.message} />
                </div>
              </div>

              <div>
                <Label htmlFor="subject">Subject</Label>
                <Input id="subject" className="mt-2" {...form.register("subject")} />
                <FieldError message={form.formState.errors.subject?.message} />
              </div>

              <div>
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="body">Body</Label>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const templateKind = emailTemplateService.resolveTemplateKind({
                        versionNumber: version.versionNumber,
                        priorDeliveryCount,
                      });
                      const includesAttachment =
                        form.getValues("deliveryMode") === "attachment_only" ||
                        form.getValues("deliveryMode") === "attachment_and_link";
                      const includesSecureLink =
                        form.getValues("deliveryMode") === "secure_link_only" ||
                        form.getValues("deliveryMode") === "attachment_and_link";

                      form.setValue(
                        "subject",
                        emailTemplateService.buildDefaultSubject({
                          templateKind,
                          proposalNumber: proposal.proposalNumber,
                          versionNumber: version.versionNumber,
                        }),
                        { shouldDirty: true },
                      );
                      form.setValue(
                        "body",
                        emailTemplateService.buildDefaultBody({
                          templateKind,
                          clientCompanyName: clientName || "your team",
                          senderDisplayName,
                          includesAttachment,
                          includesSecureLink,
                        }),
                        { shouldDirty: true },
                      );
                    }}
                  >
                    Reset To Branded Defaults
                  </Button>
                </div>
                <Textarea
                  id="body"
                  className="mt-2 min-h-52"
                  {...form.register("body")}
                />
                <FieldError message={form.formState.errors.body?.message} />
              </div>
            </div>

            <div className="space-y-6">
              <div className="rounded-[1.75rem] border border-white/80 bg-white/88 p-5 shadow-[0_24px_60px_-36px_rgba(15,42,51,0.25)]">
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">Readiness</p>
                <div className="mt-4 space-y-3">
                  {readinessChecklist.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-[1.25rem] border border-border/70 bg-background/75 px-4 py-3"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-sm text-foreground">{item.label}</p>
                        <Badge variant={item.satisfied ? "default" : "outline"}>
                          {item.satisfied ? "Ready" : "Needed"}
                        </Badge>
                      </div>
                      {!item.satisfied && item.detail ? (
                        <p className="mt-2 text-sm text-muted-foreground">{item.detail}</p>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-[1.75rem] border border-white/80 bg-white/88 p-5 shadow-[0_24px_60px_-36px_rgba(15,42,51,0.25)]">
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">Delivery Preview</p>
                <div className="mt-4 space-y-4">
                  <div className="rounded-[1.25rem] bg-[linear-gradient(135deg,#0F5C5B,#183B3D)] p-5 text-white">
                    <p className="text-xs uppercase tracking-[0.22em] opacity-75">M-Tex Cleaning</p>
                    <p className="mt-3 text-xl">{watchedValues.subject || "Subject preview"}</p>
                    <p className="mt-3 text-sm leading-6 opacity-85">
                      {watchedValues.body || "Body preview"}
                    </p>
                  </div>
                  <div className="rounded-[1.25rem] border border-border/70 bg-background/75 p-4 text-sm text-muted-foreground">
                    <div className="flex items-center gap-2">
                      <Mail className="size-4 text-primary" />
                      {watchedValues.deliveryMode === "attachment_only" ? "PDF attachment included." : null}
                      {watchedValues.deliveryMode === "secure_link_only" ? "Secure proposal link included." : null}
                      {watchedValues.deliveryMode === "attachment_and_link"
                        ? "PDF attachment and secure proposal link included."
                        : null}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <DialogFooter className="border-t border-border/60 px-0 pt-4">
            <Button
              type="button"
              size="lg"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" size="lg" disabled={isSubmitting || !canSend}>
              {isSubmitting ? (
                <LoaderCircle className="size-4 animate-spin" />
              ) : (
                <Send className="size-4" />
              )}
              {isSubmitting ? "Sending..." : intentLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
