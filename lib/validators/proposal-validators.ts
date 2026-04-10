import { z } from "zod";

import { proposalLengthTypes, proposalStatuses, proposalTemplateTypes, termsTemplateTypes } from "@/lib/utils/proposals";
import { walkthroughFrequencyOptions } from "@/lib/utils/walkthroughs";

const optionalNumericString = z
  .string()
  .trim()
  .refine((value) => value.length === 0 || Number.isFinite(Number(value)), {
    message: "Enter a valid number.",
  });

export const proposalScopeBulletFormSchema = z.object({
  id: z.string(),
  text: z.string().trim(),
});

export const proposalScopeSectionFormSchema = z.object({
  id: z.string(),
  title: z.string().trim(),
  bullets: z.array(proposalScopeBulletFormSchema),
});

export const proposalAddOnFormSchema = z.object({
  id: z.string(),
  type: z.string().trim().min(1, "Choose an add-on type."),
  label: z.string().trim().min(1, "Label is required."),
  description: z.string().trim(),
  amount: optionalNumericString,
  quantity: optionalNumericString,
  unit: z.string().trim(),
  includedInClientView: z.boolean(),
});

export const proposalFormSchema = z.object({
  proposalId: z.string().trim(),
  versionId: z.string().trim(),
  templateType: z.union([z.enum(proposalTemplateTypes), z.literal("")]),
  proposalLengthType: z.union([z.enum(proposalLengthTypes), z.literal("")]),
  serviceType: z.string().trim(),
  frequency: z.union([z.enum(walkthroughFrequencyOptions), z.literal("")]),
  frequencyCustom: z.string().trim(),
  startDate: z.string().trim(),
  expirationDate: z.string().trim(),
  basePrice: optionalNumericString,
  oneTimePrice: optionalNumericString,
  startupFee: optionalNumericString,
  consumablesCharge: optionalNumericString,
  discountType: z.enum(["fixed", "percent"]),
  discountValue: optionalNumericString,
  discountReason: z.string().trim(),
  taxEnabled: z.boolean(),
  taxRate: optionalNumericString,
  scopeSummary: z.string().trim(),
  scopeSections: z.array(proposalScopeSectionFormSchema).min(1),
  clientNotes: z.string().trim(),
  internalNotes: z.string().trim(),
  termsTemplateId: z.string().trim(),
  termsTitleSnapshot: z.string().trim(),
  termsBodySnapshot: z.string().trim(),
  selectedServiceLibraryIds: z.array(z.string()),
  addOns: z.array(proposalAddOnFormSchema),
  status: z.enum(proposalStatuses),
  lostReasonNote: z.string().trim(),
});

export const reminderFormSchema = z.object({
  dueDate: z.string().trim().min(1, "Due date is required."),
  note: z.string().trim().min(1, "Reminder note is required."),
  completed: z.boolean(),
});

export const termsTemplateFormSchema = z.object({
  type: z.enum(termsTemplateTypes),
  title: z.string().trim().min(1, "Title is required."),
  body: z.string().trim().min(1, "Terms body is required."),
  active: z.boolean(),
});

export type ProposalScopeBulletFormValues = z.infer<typeof proposalScopeBulletFormSchema>;
export type ProposalScopeSectionFormValues = z.infer<typeof proposalScopeSectionFormSchema>;
export type ProposalAddOnFormValues = z.infer<typeof proposalAddOnFormSchema>;
export type ProposalFormValues = z.infer<typeof proposalFormSchema>;
export type ReminderFormValues = z.infer<typeof reminderFormSchema>;
export type TermsTemplateFormValues = z.infer<typeof termsTemplateFormSchema>;

export function parseProposalNumericInput(value: string) {
  return value.trim().length > 0 ? Number(value) : null;
}
