import { z } from "zod";

const hexColor = z
  .string()
  .trim()
  .regex(/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, "Use a hex color like #0F5C5B.");

const emailField = z
  .string()
  .trim()
  .refine(
    (value) => value.length === 0 || z.email().safeParse(value).success,
    "Enter a valid sender email.",
  );

export const settingsFormSchema = z.object({
  companyName: z.string().trim().min(1, "Company name is required."),
  senderEmail: emailField,
  footerText: z.string().trim(),
  primaryBrandColor: hexColor,
  secondaryBrandColor: hexColor,
  logoRef: z.string().trim(),
  proposalDefaultsJson: z
    .string()
    .trim()
    .refine((value) => {
      try {
        JSON.parse(value);
        return true;
      } catch {
        return false;
      }
    }, "Proposal defaults must be valid JSON."),
  signatureSettingsJson: z
    .string()
    .trim()
    .refine((value) => {
      try {
        JSON.parse(value);
        return true;
      } catch {
        return false;
      }
    }, "Signature settings must be valid JSON."),
  deliverySettingsJson: z
    .string()
    .trim()
    .refine((value) => {
      try {
        JSON.parse(value);
        return true;
      } catch {
        return false;
      }
    }, "Delivery settings must be valid JSON."),
});

export type SettingsFormValues = z.infer<typeof settingsFormSchema>;
