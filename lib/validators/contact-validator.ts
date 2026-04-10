import { z } from "zod";

const emailField = z
  .string()
  .trim()
  .refine(
    (value) => value.length === 0 || z.email().safeParse(value).success,
    "Enter a valid email address.",
  );

export const contactFormSchema = z.object({
  clientId: z.string().trim().min(1, "Choose a client."),
  name: z.string().trim().min(1, "Contact name is required."),
  title: z.string().trim(),
  phone: z.string().trim(),
  email: emailField,
  isPrimary: z.boolean(),
});

export type ContactFormValues = z.infer<typeof contactFormSchema>;
