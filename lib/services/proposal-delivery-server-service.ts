import "server-only";

import type { PostgrestSingleResponse } from "@supabase/supabase-js";

import { requireAuthenticatedWorkspaceSession } from "@/lib/auth/serverSessionService";
import { proposalEmailService } from "@/lib/email/proposalEmailService";
import { serverProposalPdfGenerator } from "@/lib/pdf/serverProposalPdfGenerator";
import { serverProposalPdfMapper } from "@/lib/pdf/serverProposalPdfMapper";
import { proposalAccessTokenService } from "@/lib/security/proposalAccessTokenService";
import { defaultDeliverySettings, defaultSignatureSettings } from "@/lib/settings/settings-defaults";
import { serverAuditLogService } from "@/lib/services/server-audit-log-service";
import { getServerAppBaseUrl } from "@/lib/server/app-url";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import type {
  AppSettings,
  Proposal,
  ProposalAddOn,
  ProposalDelivery,
  ProposalDeliveryMode,
  ProposalVersion,
  ProposalVersionSourceSnapshot,
} from "@/lib/types/entities";
import { nowIso } from "@/lib/utils/dates";
import { createId } from "@/lib/utils/id";
import { safeJsonParse, safeJsonStringify } from "@/lib/utils/json";
import { createEmptyProposalVersionSourceSnapshot } from "@/lib/utils/proposals";

function snakeToCamel(value: string) {
  return value.replace(/_([a-z])/g, (_, segment: string) => segment.toUpperCase());
}

function toCamelCaseKeys<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => toCamelCaseKeys(item)) as T;
  }

  if (value && typeof value === "object" && !(value instanceof Date)) {
    return Object.entries(value as Record<string, unknown>).reduce<Record<string, unknown>>(
      (accumulator, [key, entry]) => {
        accumulator[snakeToCamel(key)] = toCamelCaseKeys(entry);
        return accumulator;
      },
      {},
    ) as T;
  }

  return value;
}

function buildPdfFilename(proposal: Proposal) {
  const proposalSlug = proposal.proposalNumber
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return `proposal-${proposalSlug}-final.pdf`;
}

function getAppSettingsDeliveryConfig(appSettings: AppSettings | null) {
  return safeJsonParse(
    appSettings?.deliverySettingsJson ?? "",
    defaultDeliverySettings,
  );
}

function getAppSettingsApprovalStatement(appSettings: AppSettings | null) {
  return safeJsonParse(appSettings?.signatureSettingsJson ?? "", defaultSignatureSettings)
    .approvalStatement;
}

async function unwrapSingle<T>(
  response: PostgrestSingleResponse<T>,
  notFoundMessage: string,
) {
  if (response.error) {
    throw new Error(response.error.message);
  }

  if (!response.data) {
    throw new Error(notFoundMessage);
  }

  return response.data;
}

async function loadSendContext(workspaceId: string, proposalId: string, versionId: string) {
  const admin = getSupabaseAdminClient();
  const proposalRow = await unwrapSingle(
    await admin
      .from("proposals")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("id", proposalId)
      .is("deleted_at", null)
      .maybeSingle(),
    "Proposal not found.",
  );
  const versionRow = await unwrapSingle(
    await admin
      .from("proposal_versions")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("proposal_id", proposalId)
      .eq("id", versionId)
      .is("deleted_at", null)
      .maybeSingle(),
    "Proposal version not found.",
  );
  const addOnsResponse = await admin
    .from("proposal_add_ons")
    .select("*")
    .eq("workspace_id", workspaceId)
    .eq("proposal_version_id", versionId)
    .is("deleted_at", null)
    .order("created_at", { ascending: true });
  const settingsResponse = await admin
    .from("app_settings")
    .select("*")
    .eq("workspace_id", workspaceId)
    .is("deleted_at", null)
    .maybeSingle();
  const deliveriesResponse = await admin
    .from("proposal_deliveries")
    .select("id", { count: "exact", head: true })
    .eq("workspace_id", workspaceId)
    .eq("proposal_id", proposalId)
    .is("deleted_at", null);
  const versionDeliveriesResponse = await admin
    .from("proposal_deliveries")
    .select("id", { count: "exact", head: true })
    .eq("workspace_id", workspaceId)
    .eq("proposal_id", proposalId)
    .eq("proposal_version_id", versionId)
    .is("deleted_at", null);

  if (addOnsResponse.error) {
    throw new Error(addOnsResponse.error.message);
  }

  if (settingsResponse.error) {
    throw new Error(settingsResponse.error.message);
  }

  if (deliveriesResponse.error) {
    throw new Error(deliveriesResponse.error.message);
  }

  if (versionDeliveriesResponse.error) {
    throw new Error(versionDeliveriesResponse.error.message);
  }

  return {
    proposal: toCamelCaseKeys(proposalRow) as Proposal,
    version: toCamelCaseKeys(versionRow) as ProposalVersion,
    addOns: toCamelCaseKeys(addOnsResponse.data ?? []) as ProposalAddOn[],
    appSettings: settingsResponse.data
      ? (toCamelCaseKeys(settingsResponse.data) as AppSettings)
      : null,
    priorDeliveryCount: deliveriesResponse.count ?? 0,
    priorVersionDeliveryCount: versionDeliveriesResponse.count ?? 0,
  };
}

export const proposalDeliveryServerService = {
  async sendProposal(params: {
    proposalId: string;
    proposalVersionId: string;
    recipientEmail: string;
    deliveryMode: ProposalDeliveryMode;
    subject: string;
    body: string;
  }) {
    const session = await requireAuthenticatedWorkspaceSession();
    const admin = getSupabaseAdminClient();
    const timestamp = nowIso();
    const context = await loadSendContext(
      session.workspaceId,
      params.proposalId,
      params.proposalVersionId,
    );
    const deliverySettings = getAppSettingsDeliveryConfig(context.appSettings);
    const approvalStatement = getAppSettingsApprovalStatement(context.appSettings);
    const sourceSnapshot = safeJsonParse<ProposalVersionSourceSnapshot>(
      context.version.versionSnapshotJson,
      createEmptyProposalVersionSourceSnapshot(),
    );

    if (context.version.signedAt || context.version.signedPdfBlobRef) {
      throw new Error("Signed proposal copy delivery is reserved for a later phase.");
    }

    const statusForDelivery = context.proposal.status === "Draft" ? "Sent" : context.proposal.status;
    const deliverySnapshot = await serverProposalPdfMapper.mapProposalVersion({
      proposal: context.proposal,
      version: context.version,
      addOns: context.addOns,
      sourceSnapshot,
      status: statusForDelivery,
      generatedAt: timestamp,
      isHistoricalVersion: context.proposal.currentVersionId !== context.version.id,
      approvalStatement,
    });
    const includesAttachment =
      params.deliveryMode === "attachment_only" ||
      params.deliveryMode === "attachment_and_link";
    const includesSecureLink =
      params.deliveryMode === "secure_link_only" ||
      params.deliveryMode === "attachment_and_link";
    const templateKind = proposalEmailService.buildTemplateKind({
      versionNumber: context.version.versionNumber,
      priorDeliveryCount: context.priorDeliveryCount,
    });
    const senderDisplayName =
      deliverySettings.senderDisplayName?.trim() ||
      session.fullName ||
      context.appSettings?.companyName ||
      sourceSnapshot.brand.companyName;
    const replyToEmail =
      deliverySettings.replyToEmail?.trim() ||
      context.appSettings?.senderEmail ||
      session.email;
    const subject =
      params.subject.trim() ||
      proposalEmailService.buildDefaultSubject({
        templateKind,
        proposalNumber: context.proposal.proposalNumber,
        versionNumber: context.version.versionNumber,
      });
    const body =
      params.body.trim() ||
      proposalEmailService.buildDefaultBody({
        templateKind,
        clientCompanyName:
          sourceSnapshot.client?.companyName || "your team",
        senderDisplayName,
        includesAttachment,
        includesSecureLink,
      });

    let secureToken = "";
    let publicUrlSnapshot = "";
    let tokenExpiresAt = "";

    if (includesSecureLink) {
      const tokenPair = proposalAccessTokenService.createTokenPair(
        await getServerAppBaseUrl(),
      );
      secureToken = tokenPair.tokenHash;
      publicUrlSnapshot = tokenPair.publicUrl;

      if (deliverySettings.linkExpirationEnabled) {
        tokenExpiresAt = new Date(
          Date.now() + deliverySettings.linkExpirationDays * 86_400_000,
        ).toISOString();
      }
    }

    const deliveryId = createId("proposal-delivery");
    const pendingDelivery: ProposalDelivery = {
      id: deliveryId,
      workspaceId: session.workspaceId,
      ownerUserId: session.authUserId,
      lastModifiedBy: session.authUserId,
      proposalId: context.proposal.id,
      proposalVersionId: context.version.id,
      deliveryMode: params.deliveryMode,
      recipientEmail: params.recipientEmail.trim().toLowerCase(),
      subjectSnapshot: subject,
      bodySnapshot: body,
      secureToken,
      publicUrlSnapshot,
      tokenStatus: includesSecureLink ? "active" : "revoked",
      tokenExpiresAt,
      sentAt: "",
      openedAt: "",
      viewedAt: "",
      signingStartedAt: "",
      signedAt: "",
      status: "pending",
      deliverySnapshotJson: safeJsonStringify(deliverySnapshot),
      signedArtifactRef: "",
      senderUserId: session.authUserId,
      senderDisplayNameSnapshot: senderDisplayName,
      replyToEmailSnapshot: replyToEmail,
      errorMessage: "",
      createdAt: timestamp,
      updatedAt: timestamp,
      deletedAt: undefined,
      lastSyncedAt: timestamp,
    };

    const { error: insertError } = await admin.from("proposal_deliveries").insert({
      id: pendingDelivery.id,
      workspace_id: session.workspaceId,
      proposal_id: pendingDelivery.proposalId,
      proposal_version_id: pendingDelivery.proposalVersionId,
      delivery_mode: pendingDelivery.deliveryMode,
      recipient_email: pendingDelivery.recipientEmail,
      subject_snapshot: pendingDelivery.subjectSnapshot,
      body_snapshot: pendingDelivery.bodySnapshot,
      secure_token: pendingDelivery.secureToken,
      public_url_snapshot: pendingDelivery.publicUrlSnapshot,
      token_status: pendingDelivery.tokenStatus,
      token_expires_at: pendingDelivery.tokenExpiresAt,
      sent_at: pendingDelivery.sentAt,
      opened_at: pendingDelivery.openedAt,
      viewed_at: pendingDelivery.viewedAt,
      signing_started_at: pendingDelivery.signingStartedAt,
      signed_at: pendingDelivery.signedAt,
      status: pendingDelivery.status,
      delivery_snapshot_json: pendingDelivery.deliverySnapshotJson,
      signed_artifact_ref: pendingDelivery.signedArtifactRef,
      sender_user_id: pendingDelivery.senderUserId,
      sender_display_name_snapshot: pendingDelivery.senderDisplayNameSnapshot,
      reply_to_email_snapshot: pendingDelivery.replyToEmailSnapshot,
      error_message: pendingDelivery.errorMessage,
      last_modified_by: session.authUserId,
      synced_at: timestamp,
      created_at: timestamp,
      updated_at: timestamp,
    });

    if (insertError) {
      throw new Error(insertError.message);
    }

    await serverAuditLogService.record({
      workspaceId: session.workspaceId,
      entityType: "proposal",
      entityId: context.proposal.id,
      action: "proposal-send-initiated",
      actorAuthUserId: session.authUserId,
      details: {
        proposalId: context.proposal.id,
        proposalNumber: context.proposal.proposalNumber,
        versionId: context.version.id,
        versionNumber: context.version.versionNumber,
        deliveryId,
        summary: `Started proposal delivery for ${context.proposal.proposalNumber}.`,
      },
    });
    await serverAuditLogService.record({
      workspaceId: session.workspaceId,
      entityType: "proposalDelivery",
      entityId: deliveryId,
      action: "delivery-record-created",
      actorAuthUserId: session.authUserId,
      details: {
        proposalId: context.proposal.id,
        proposalNumber: context.proposal.proposalNumber,
        versionId: context.version.id,
        versionNumber: context.version.versionNumber,
        recipientEmail: pendingDelivery.recipientEmail,
        deliveryMode: pendingDelivery.deliveryMode,
        summary: `Created delivery record for ${context.proposal.proposalNumber}.`,
      },
    });

    if (includesSecureLink) {
      await serverAuditLogService.record({
        workspaceId: session.workspaceId,
        entityType: "proposalDelivery",
        entityId: deliveryId,
        action: "secure-link-generated",
        actorAuthUserId: session.authUserId,
        details: {
          proposalId: context.proposal.id,
          proposalNumber: context.proposal.proposalNumber,
          versionId: context.version.id,
          versionNumber: context.version.versionNumber,
          summary: `Generated a secure proposal link for ${context.proposal.proposalNumber}.`,
        },
      });
    }

    try {
      const attachments =
        includesAttachment
          ? [
              {
                filename: buildPdfFilename(context.proposal),
                contentBase64: (
                  await serverProposalPdfGenerator.renderBuffer(deliverySnapshot)
                ).toString("base64"),
                contentType: "application/pdf",
              },
            ]
          : [];
      const emailResult = await proposalEmailService.sendProposalDelivery({
        templateKind,
        companyName:
          context.appSettings?.companyName || sourceSnapshot.brand.companyName,
        brandPrimaryColor: sourceSnapshot.brand.brandColors.primary,
        brandSecondaryColor: sourceSnapshot.brand.brandColors.secondary,
        senderDisplayName,
        replyToEmail,
        recipientEmail: pendingDelivery.recipientEmail,
        proposalNumber: context.proposal.proposalNumber,
        versionNumber: context.version.versionNumber,
        proposalTitle: deliverySnapshot.proposal.title,
        clientCompanyName:
          sourceSnapshot.client?.companyName || "Client",
        expirationDate: context.version.expirationDate,
        subject,
        messageBody: body,
        secureProposalUrl: publicUrlSnapshot || undefined,
        includesAttachment,
        attachments,
      });
      const sentAt = nowIso();
      const finalizedDelivery: ProposalDelivery = {
        ...pendingDelivery,
        sentAt,
        status: "sent",
        updatedAt: sentAt,
        errorMessage: "",
        lastSyncedAt: sentAt,
      };

      const { error: deliveryUpdateError } = await admin
        .from("proposal_deliveries")
        .update({
          sent_at: sentAt,
          status: "sent",
          error_message: "",
          updated_at: sentAt,
          synced_at: sentAt,
          last_modified_by: session.authUserId,
        })
        .eq("workspace_id", session.workspaceId)
        .eq("id", deliveryId);

      if (deliveryUpdateError) {
        throw new Error(deliveryUpdateError.message);
      }

      const { error: proposalUpdateError } = await admin
        .from("proposals")
        .update({
          status: context.proposal.status === "Draft" ? "Sent" : context.proposal.status,
          updated_at: sentAt,
          synced_at: sentAt,
          last_modified_by: session.authUserId,
        })
        .eq("workspace_id", session.workspaceId)
        .eq("id", context.proposal.id);

      if (proposalUpdateError) {
        throw new Error(proposalUpdateError.message);
      }

      const { error: versionUpdateError } = await admin
        .from("proposal_versions")
        .update({
          sent_at: context.version.sentAt || sentAt,
          updated_at: sentAt,
          synced_at: sentAt,
          last_modified_by: session.authUserId,
        })
        .eq("workspace_id", session.workspaceId)
        .eq("id", context.version.id);

      if (versionUpdateError) {
        throw new Error(versionUpdateError.message);
      }

      await serverAuditLogService.record({
        workspaceId: session.workspaceId,
        entityType: "proposal",
        entityId: context.proposal.id,
        action:
          context.priorVersionDeliveryCount > 0
            ? "proposal-resend-same-version"
            : context.priorDeliveryCount > 0 || context.version.versionNumber > 1
              ? "proposal-revised-version-sent"
              : "proposal-send-succeeded",
        actorAuthUserId: session.authUserId,
        details: {
          proposalId: context.proposal.id,
          proposalNumber: context.proposal.proposalNumber,
          versionId: context.version.id,
          versionNumber: context.version.versionNumber,
          deliveryId,
          recipientEmail: pendingDelivery.recipientEmail,
          deliveryMode: pendingDelivery.deliveryMode,
          sendKind:
            context.priorVersionDeliveryCount > 0
              ? "resend-same-version"
              : context.priorDeliveryCount > 0 || context.version.versionNumber > 1
                ? "revised-version"
                : "initial-send",
          provider: emailResult.sendResult.provider,
          providerMessageId: emailResult.sendResult.messageId,
          summary: `Sent ${context.proposal.proposalNumber} to ${pendingDelivery.recipientEmail}.`,
        },
      });

      return {
        delivery: finalizedDelivery,
        publicUrl: publicUrlSnapshot,
        emailMessageId: emailResult.sendResult.messageId,
      };
    } catch (error) {
      const failedAt = nowIso();
      const errorMessage =
        error instanceof Error ? error.message : "Proposal delivery failed.";

      await admin
        .from("proposal_deliveries")
        .update({
          status: "failed",
          error_message: errorMessage,
          updated_at: failedAt,
          synced_at: failedAt,
          last_modified_by: session.authUserId,
        })
        .eq("workspace_id", session.workspaceId)
        .eq("id", deliveryId);

      await serverAuditLogService.record({
        workspaceId: session.workspaceId,
        entityType: "proposal",
        entityId: context.proposal.id,
        action: "proposal-send-failed",
        actorAuthUserId: session.authUserId,
        details: {
          proposalId: context.proposal.id,
          proposalNumber: context.proposal.proposalNumber,
          versionId: context.version.id,
          versionNumber: context.version.versionNumber,
          deliveryId,
          recipientEmail: pendingDelivery.recipientEmail,
          deliveryMode: pendingDelivery.deliveryMode,
          summary: `Failed to send ${context.proposal.proposalNumber} to ${pendingDelivery.recipientEmail}.`,
          description: errorMessage,
        },
      });

      throw Object.assign(new Error(errorMessage), {
        delivery: {
          ...pendingDelivery,
          status: "failed" as const,
          errorMessage,
          updatedAt: failedAt,
          lastSyncedAt: failedAt,
        } satisfies ProposalDelivery,
      });
    }
  },

  async revokeDelivery(deliveryId: string) {
    const session = await requireAuthenticatedWorkspaceSession();
    const admin = getSupabaseAdminClient();
    const deliveryRow = await unwrapSingle(
      await admin
        .from("proposal_deliveries")
        .select("*")
        .eq("workspace_id", session.workspaceId)
        .eq("id", deliveryId)
        .is("deleted_at", null)
        .maybeSingle(),
      "Delivery record not found.",
    );
    const timestamp = nowIso();
    const { error } = await admin
      .from("proposal_deliveries")
      .update({
        token_status: "revoked",
        updated_at: timestamp,
        synced_at: timestamp,
        last_modified_by: session.authUserId,
      })
      .eq("workspace_id", session.workspaceId)
      .eq("id", deliveryId);

    if (error) {
      throw new Error(error.message);
    }

    const delivery = {
      ...(toCamelCaseKeys(deliveryRow) as ProposalDelivery),
      tokenStatus: "revoked" as const,
      updatedAt: timestamp,
      lastSyncedAt: timestamp,
    };

    await serverAuditLogService.record({
      workspaceId: session.workspaceId,
      entityType: "proposalDelivery",
      entityId: deliveryId,
      action: "secure-link-revoked",
      actorAuthUserId: session.authUserId,
      details: {
        proposalId: delivery.proposalId,
        versionId: delivery.proposalVersionId,
        recipientEmail: delivery.recipientEmail,
        summary: "Revoked a secure proposal link.",
      },
    });

    return delivery;
  },
};
