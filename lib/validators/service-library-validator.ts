import { z } from "zod";

export const serviceLibraryFormSchema = z.object({
  category: z.string().trim().min(1, "Category is required."),
  name: z.string().trim().min(1, "Service name is required."),
  defaultDescription: z.string().trim(),
  defaultScopeBullet: z.string().trim(),
  pricingSuggestionType: z.enum([
    "flat",
    "range",
    "per-square-foot",
    "hours-based",
    "custom",
  ]),
  defaultPricingHintsJson: z
    .string()
    .trim()
    .refine((value) => {
      try {
        JSON.parse(value);
        return true;
      } catch {
        return false;
      }
    }, "Pricing hints must be valid JSON."),
  active: z.boolean(),
});

export type ServiceLibraryFormValues = z.infer<typeof serviceLibraryFormSchema>;
