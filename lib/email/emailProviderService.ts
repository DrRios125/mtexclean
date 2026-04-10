import "server-only";

import type { EmailSendRequest } from "@/lib/email/emailTypes";
import { resendEmailProvider } from "@/lib/email/providers/resend-email-provider";

export const emailProviderService = {
  getProviderName() {
    return "resend" as const;
  },

  isConfigured() {
    return resendEmailProvider.isConfigured();
  },

  async send(request: EmailSendRequest) {
    return resendEmailProvider.send(request);
  },
};
