import { z } from "zod";

export const proposalDeliveryFormSchema = z.object({
  recipientEmail: z.email("Enter a valid recipient email."),
  deliveryMode: z.enum([
    "attachment_only",
    "secure_link_only",
    "attachment_and_link",
  ]),
  subject: z.string().trim().min(1, "Subject is required."),
  body: z.string().trim().min(1, "Body is required."),
});

export type ProposalDeliveryFormValues = z.infer<typeof proposalDeliveryFormSchema>;
