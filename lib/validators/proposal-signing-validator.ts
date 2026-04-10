import { z } from "zod";

export const proposalSigningFormSchema = z.object({
  signerName: z.string().trim().min(1, "Signer name is required."),
  signerEmail: z
    .string()
    .trim()
    .refine(
      (value) => value.length === 0 || z.email().safeParse(value).success,
      "Enter a valid signer email.",
    ),
  signerTitle: z.string().trim(),
  signatureDataUrl: z.string().trim().min(1, "Signature is required."),
});

export const proposalOnboardingFormSchema = z.object({
  preferredStartDate: z.string().trim(),
  alarmEntryNotes: z.string().trim(),
  specialInstructions: z.string().trim(),
});

export type ProposalSigningFormValues = z.infer<typeof proposalSigningFormSchema>;
export type ProposalOnboardingFormValues = z.infer<typeof proposalOnboardingFormSchema>;
