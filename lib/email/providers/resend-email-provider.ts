import "server-only";

import type { EmailSendRequest, EmailSendResult } from "@/lib/email/emailTypes";
import { nowIso } from "@/lib/utils/dates";

const RESEND_API_URL = "https://api.resend.com/emails";

export const resendEmailProvider = {
  isConfigured() {
    return Boolean(process.env.RESEND_API_KEY?.trim());
  },

  async send(request: EmailSendRequest): Promise<EmailSendResult> {
    const apiKey = process.env.RESEND_API_KEY?.trim();

    if (!apiKey) {
      throw new Error("Resend is not configured. Add RESEND_API_KEY on the server.");
    }

    const response = await fetch(RESEND_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: request.from,
        to: request.to,
        subject: request.subject,
        html: request.html,
        text: request.text,
        reply_to: request.replyTo || undefined,
        attachments: request.attachments?.map((attachment) => ({
          filename: attachment.filename,
          content: attachment.contentBase64,
          content_type: attachment.contentType,
        })),
      }),
      cache: "no-store",
    });

    const payload = (await response.json().catch(() => null)) as
      | { id?: string; message?: string; error?: string }
      | null;

    if (!response.ok || !payload?.id) {
      throw new Error(
        payload?.message ||
          payload?.error ||
          "Resend did not accept the email request.",
      );
    }

    return {
      provider: "resend",
      messageId: payload.id,
      acceptedAt: nowIso(),
    };
  },
};
