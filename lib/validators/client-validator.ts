import { z } from "zod";

export const clientFormSchema = z.object({
  companyName: z.string().trim().min(1, "Company name is required."),
  currentCleaningProvider: z.string().trim(),
  referredBy: z.string().trim(),
  notes: z.string().trim(),
});

export type ClientFormValues = z.infer<typeof clientFormSchema>;
