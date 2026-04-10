import "server-only";

import { emailProviderService } from "@/lib/email/emailProviderService";
import { emailTemplateService } from "@/lib/email/emailTemplateService";
import type {
  EmailAttachment,
  ProposalEmailTemplateKind,
} from "@/lib/email/emailTypes";

function formatFromAddress(displayName: string) {
  const fromEmail =
    process.env.RESEND_FROM_EMAIL?.trim() || "onboarding@resend.dev";
  return `${displayName} <${fromEmail}>`;
}

export const proposalEmailService = {
  buildTemplateKind(params: { versionNumber: number; priorDeliveryCount: number }) {
    return emailTemplateService.resolveTemplateKind(params);
  },

  buildDefaultSubject(params: {
    templateKind: ProposalEmailTemplateKind;
    proposalNumber: string;
    versionNumber: number;
  }) {
    return emailTemplateService.buildDefaultSubject(params);
  },

  buildDefaultBody(params: {
    templateKind: ProposalEmailTemplateKind;
    clientCompanyName: string;
    senderDisplayName: string;
    includesAttachment: boolean;
    includesSecureLink: boolean;
  }) {
    return emailTemplateService.buildDefaultBody(params);
  },

  async sendProposalDelivery(params: {
    templateKind: ProposalEmailTemplateKind;
    companyName: string;
    brandPrimaryColor: string;
    brandSecondaryColor: string;
    senderDisplayName: string;
    replyToEmail: string;
    recipientEmail: string;
    proposalNumber: string;
    versionNumber: number;
    proposalTitle: string;
    clientCompanyName: string;
    expirationDate: string;
    subject: string;
    messageBody: string;
    secureProposalUrl?: string;
    includesAttachment: boolean;
    attachments?: EmailAttachment[];
  }) {
    const rendered = emailTemplateService.renderProposalDeliveryTemplate({
      templateKind: params.templateKind,
      companyName: params.companyName,
      brandPrimaryColor: params.brandPrimaryColor,
      brandSecondaryColor: params.brandSecondaryColor,
      senderDisplayName: params.senderDisplayName,
      proposalNumber: params.proposalNumber,
      versionNumber: params.versionNumber,
      proposalTitle: params.proposalTitle,
      clientCompanyName: params.clientCompanyName,
      expirationDate: params.expirationDate,
      subjectOverride: params.subject,
      messageBody: params.messageBody,
      secureProposalUrl: params.secureProposalUrl,
      includesAttachment: params.includesAttachment,
    });

    const sendResult = await emailProviderService.send({
      from: formatFromAddress(params.senderDisplayName || params.companyName),
      to: [params.recipientEmail],
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      replyTo: params.replyToEmail || undefined,
      attachments: params.attachments,
    });

    return {
      ...rendered,
      sendResult,
    };
  },
};
