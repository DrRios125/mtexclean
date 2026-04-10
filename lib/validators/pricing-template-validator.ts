import { z } from "zod";

import { walkthroughConditions, walkthroughFrequencyOptions } from "@/lib/utils/walkthroughs";

const optionalNumericString = z
  .string()
  .trim()
  .refine((value) => value.length === 0 || Number.isFinite(Number(value)), {
    message: "Enter a valid number.",
  });

export const pricingTemplateFormSchema = z
  .object({
    buildingType: z.string().trim().min(1, "Building type is required."),
    serviceType: z.string().trim().min(1, "Service type is required."),
    condition: z.union([z.enum(walkthroughConditions), z.literal("")]),
    frequency: z.union([z.enum(walkthroughFrequencyOptions), z.literal("")]),
    squareFootageRangeMin: optionalNumericString,
    squareFootageRangeMax: optionalNumericString,
    estimatedHours: optionalNumericString,
    targetMargin: optionalNumericString,
    recommendedRangeMin: optionalNumericString,
    recommendedRangeMax: optionalNumericString,
    notes: z.string().trim(),
    active: z.boolean(),
  })
  .refine((values) => {
    if (
      values.squareFootageRangeMin.length === 0 ||
      values.squareFootageRangeMax.length === 0
    ) {
      return true;
    }

    return Number(values.squareFootageRangeMax) >= Number(values.squareFootageRangeMin);
  }, {
    path: ["squareFootageRangeMax"],
    message: "Max square footage must be greater than or equal to min.",
  })
  .refine((values) => {
    if (
      values.recommendedRangeMin.length === 0 ||
      values.recommendedRangeMax.length === 0
    ) {
      return true;
    }

    return Number(values.recommendedRangeMax) >= Number(values.recommendedRangeMin);
  }, {
    path: ["recommendedRangeMax"],
    message: "Max recommended range must be greater than or equal to min.",
  });

export type PricingTemplateFormValues = z.infer<typeof pricingTemplateFormSchema>;
