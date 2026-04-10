import type { DeliverySettings, SignatureSettings } from "@/lib/types/entities";

export const defaultSignatureSettings: SignatureSettings = {
  approvalStatement:
    "By signing below, the client acknowledges review and approval of this proposal and authorizes M-Tex Cleaning to proceed based on the terms, scope, and pricing contained in this proposal.",
  requireSignerEmail: false,
  signatureDateFormat: "long",
  remoteSigningEnabled: true,
  allowRemoteSigningAfterExpiration: false,
  postSignTokenBehavior: "remain_viewable",
};

export const defaultDeliverySettings: DeliverySettings = {
  defaultDeliveryMode: "attachment_and_link",
  linkExpirationEnabled: true,
  linkExpirationDays: 14,
  senderDisplayName: "M-Tex Cleaning",
  replyToEmail: "",
  autoFollowupEnabled: true,
  sentFollowupDays: 2,
  viewedFollowupDays: 1,
  expirationWarningDays: 2,
};
