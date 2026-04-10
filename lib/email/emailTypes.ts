export type EmailProviderName = "resend";
export type ProposalEmailTemplateKind =
  | "new-proposal-delivery"
  | "revised-proposal-delivery"
  | "signed-proposal-copy-placeholder"
  | "manual-reminder-placeholder";

export interface EmailAttachment {
  filename: string;
  contentBase64: string;
  contentType: string;
}

export interface EmailSendRequest {
  from: string;
  to: string[];
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  attachments?: EmailAttachment[];
}

export interface EmailSendResult {
  provider: EmailProviderName;
  messageId: string;
  acceptedAt: string;
}

export interface ProposalEmailTemplateInput {
  templateKind: ProposalEmailTemplateKind;
  companyName: string;
  brandPrimaryColor: string;
  brandSecondaryColor: string;
  senderDisplayName: string;
  proposalNumber: string;
  versionNumber: number;
  proposalTitle: string;
  clientCompanyName: string;
  expirationDate: string;
  subjectOverride?: string;
  messageBody: string;
  secureProposalUrl?: string;
  includesAttachment: boolean;
}

export interface ProposalEmailTemplateResult {
  templateKind: ProposalEmailTemplateKind;
  subject: string;
  html: string;
  text: string;
}
