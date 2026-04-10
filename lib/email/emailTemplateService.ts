import type {
  ProposalEmailTemplateInput,
  ProposalEmailTemplateKind,
  ProposalEmailTemplateResult,
} from "@/lib/email/emailTypes";

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalizeParagraphs(value: string) {
  return value
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((chunk) => chunk.trim())
    .filter(Boolean);
}

function formatDate(value: string) {
  if (!value) {
    return "Not set";
  }

  const date = new Date(`${value}T00:00:00`);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function buildSubject(
  templateKind: ProposalEmailTemplateKind,
  proposalNumber: string,
  versionNumber: number,
) {
  if (templateKind === "revised-proposal-delivery") {
    return `Updated proposal ${proposalNumber} (Version ${versionNumber})`;
  }

  if (templateKind === "signed-proposal-copy-placeholder") {
    return `Signed proposal copy ${proposalNumber}`;
  }

  if (templateKind === "manual-reminder-placeholder") {
    return `Proposal reminder ${proposalNumber}`;
  }

  return `Proposal ${proposalNumber} (Version ${versionNumber})`;
}

function buildDefaultBody(params: {
  templateKind: ProposalEmailTemplateKind;
  clientCompanyName: string;
  senderDisplayName: string;
  includesAttachment: boolean;
  includesSecureLink: boolean;
}) {
  const intro =
    params.templateKind === "revised-proposal-delivery"
      ? `Please review the revised proposal for ${params.clientCompanyName}.`
      : `Please review the proposal prepared for ${params.clientCompanyName}.`;
  const deliveryNotes = [
    params.includesSecureLink ? "A secure proposal link is included below for review." : "",
    params.includesAttachment ? "A PDF copy is attached for convenient offline review." : "",
  ].filter(Boolean);

  return [
    intro,
    ...deliveryNotes,
    `If any questions come up, reply directly and ${params.senderDisplayName} will follow up.`,
  ].join("\n\n");
}

export const emailTemplateService = {
  resolveTemplateKind(params: {
    versionNumber: number;
    priorDeliveryCount: number;
  }) {
    if (params.versionNumber > 1 || params.priorDeliveryCount > 0) {
      return "revised-proposal-delivery" satisfies ProposalEmailTemplateKind;
    }

    return "new-proposal-delivery" satisfies ProposalEmailTemplateKind;
  },

  buildDefaultSubject(params: {
    templateKind: ProposalEmailTemplateKind;
    proposalNumber: string;
    versionNumber: number;
  }) {
    return buildSubject(
      params.templateKind,
      params.proposalNumber,
      params.versionNumber,
    );
  },

  buildDefaultBody(params: {
    templateKind: ProposalEmailTemplateKind;
    clientCompanyName: string;
    senderDisplayName: string;
    includesAttachment: boolean;
    includesSecureLink: boolean;
  }) {
    return buildDefaultBody(params);
  },

  renderProposalDeliveryTemplate(
    input: ProposalEmailTemplateInput,
  ): ProposalEmailTemplateResult {
    const subject =
      input.subjectOverride?.trim() ||
      buildSubject(input.templateKind, input.proposalNumber, input.versionNumber);
    const paragraphs = normalizeParagraphs(
      input.messageBody.trim() ||
        buildDefaultBody({
          templateKind: input.templateKind,
          clientCompanyName: input.clientCompanyName,
          senderDisplayName: input.senderDisplayName,
          includesAttachment: input.includesAttachment,
          includesSecureLink: Boolean(input.secureProposalUrl),
        }),
    );
    const escapedParagraphs = paragraphs.map((paragraph) => escapeHtml(paragraph));
    const actionCopy = input.secureProposalUrl
      ? "Open Secure Proposal"
      : "Proposal link unavailable";
    const text = [
      subject,
      "",
      ...paragraphs,
      "",
      `Proposal: ${input.proposalNumber}`,
      `Version: ${input.versionNumber}`,
      `Service: ${input.proposalTitle}`,
      `Expiration: ${formatDate(input.expirationDate)}`,
      input.secureProposalUrl ? `Secure proposal link: ${input.secureProposalUrl}` : "",
      input.includesAttachment ? "Attachment: Proposal PDF included." : "",
      "",
      `${input.companyName}`,
    ]
      .filter(Boolean)
      .join("\n");

    const html = `
      <div style="margin:0;padding:32px 12px;background:#f6f2e9;font-family:Arial,sans-serif;color:#17323a;">
        <div style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid rgba(15,92,91,0.12);border-radius:28px;overflow:hidden;box-shadow:0 24px 64px -36px rgba(15,42,51,0.32);">
          <div style="padding:28px 32px;background:linear-gradient(135deg,${input.brandPrimaryColor},#16383a);color:#f9faf8;">
            <div style="font-size:12px;letter-spacing:0.22em;text-transform:uppercase;opacity:0.72;">${escapeHtml(input.companyName)}</div>
            <h1 style="margin:14px 0 0;font-size:28px;line-height:1.15;">${escapeHtml(subject)}</h1>
            <p style="margin:12px 0 0;font-size:14px;line-height:1.6;opacity:0.82;">${escapeHtml(input.clientCompanyName)} • Proposal ${escapeHtml(input.proposalNumber)} • Version ${input.versionNumber}</p>
          </div>
          <div style="padding:32px;">
            ${escapedParagraphs
              .map(
                (paragraph) =>
                  `<p style="margin:0 0 16px;font-size:15px;line-height:1.75;color:#40585e;">${paragraph}</p>`,
              )
              .join("")}
            <div style="margin:24px 0;padding:22px;border-radius:22px;background:#f8faf8;border:1px solid rgba(15,92,91,0.10);">
              <div style="font-size:12px;letter-spacing:0.2em;text-transform:uppercase;color:#6a7e83;">Proposal Snapshot</div>
              <div style="margin-top:14px;font-size:15px;line-height:1.75;color:#17323a;">
                <div><strong>Proposal</strong>: ${escapeHtml(input.proposalNumber)}</div>
                <div><strong>Version</strong>: ${input.versionNumber}</div>
                <div><strong>Service</strong>: ${escapeHtml(input.proposalTitle)}</div>
                <div><strong>Expiration</strong>: ${escapeHtml(formatDate(input.expirationDate))}</div>
                <div><strong>Delivery</strong>: ${input.includesAttachment ? "PDF attached" : "Link only"}${input.includesAttachment && input.secureProposalUrl ? " + secure link" : ""}</div>
              </div>
            </div>
            ${
              input.secureProposalUrl
                ? `<div style="margin-top:28px;">
                    <a href="${escapeHtml(input.secureProposalUrl)}" style="display:inline-block;padding:14px 20px;border-radius:999px;background:${input.brandPrimaryColor};color:#ffffff;text-decoration:none;font-weight:700;">
                      ${escapeHtml(actionCopy)}
                    </a>
                  </div>`
                : ""
            }
          </div>
          <div style="padding:20px 32px;background:#fcfaf6;border-top:1px solid rgba(15,92,91,0.08);font-size:13px;line-height:1.7;color:#6a7e83;">
            Sent by ${escapeHtml(input.senderDisplayName)} from ${escapeHtml(input.companyName)}.
            ${
              input.secureProposalUrl
                ? " The secure link above opens the exact delivered proposal version."
                : ""
            }
          </div>
        </div>
      </div>
    `.trim();

    return {
      templateKind: input.templateKind,
      subject,
      html,
      text,
    };
  },
};
