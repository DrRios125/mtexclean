import { z } from "zod";

export const locationFormSchema = z.object({
  clientId: z.string().trim().min(1, "Choose a client."),
  serviceAddress: z.string().trim(),
  billingAddress: z.string().trim(),
  buildingType: z.string().trim(),
  squareFootage: z
    .string()
    .trim()
    .refine((value) => value.length === 0 || Number.isFinite(Number(value)), {
      message: "Enter a valid square footage number.",
    }),
  notes: z.string().trim(),
});

export type LocationFormValues = z.infer<typeof locationFormSchema>;
