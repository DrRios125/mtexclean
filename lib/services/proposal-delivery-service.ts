import "client-only";

import { auditLogService } from "@/lib/services/audit-log-service";
import { proposalDeliveryRepository } from "@/lib/repositories/proposal-delivery-repository";
import { proposalRepository } from "@/lib/repositories/proposal-repository";
import { proposalVersionRepository } from "@/lib/repositories/proposal-version-repository";
import type { Proposal, ProposalDelivery, ProposalDeliveryMode, ProposalVersion } from "@/lib/types/entities";
import { nowIso } from "@/lib/utils/dates";

export const proposalDeliveryService = {
  async sendProposal(params: {
    proposal: Proposal;
    version: ProposalVersion;
    recipientEmail: string;
    deliveryMode: ProposalDeliveryMode;
    subject: string;
    body: string;
  }) {
    const response = await fetch(
      `/api/proposals/${params.proposal.id}/deliveries/send`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          proposalVersionId: params.version.id,
          recipientEmail: params.recipientEmail,
          deliveryMode: params.deliveryMode,
          subject: params.subject,
          body: params.body,
        }),
      },
    );
    const payload = (await response.json().catch(() => null)) as
      | {
          delivery?: ProposalDelivery;
          publicUrl?: string;
          error?: string;
        }
      | null;

    if (payload?.delivery) {
      await proposalDeliveryRepository.create(payload.delivery);
    }

    if (!response.ok || !payload?.delivery) {
      throw Object.assign(
        new Error(payload?.error || "Unable to send the proposal."),
        {
          delivery: payload?.delivery,
        },
      );
    }

    const timestamp = payload.delivery.sentAt || nowIso();

    if (params.proposal.status === "Draft") {
      await proposalRepository.update(params.proposal.id, {
        status: "Sent",
        updatedAt: timestamp,
      });
    }

    if (!params.version.sentAt) {
      await proposalVersionRepository.update(params.version.id, {
        sentAt: timestamp,
        updatedAt: timestamp,
      });
    }

    await auditLogService.record({
      entityType: "proposal",
      entityId: params.proposal.id,
      action: "proposal-send-succeeded",
      details: {
        proposalId: params.proposal.id,
        proposalNumber: params.proposal.proposalNumber,
        versionId: params.version.id,
        versionNumber: params.version.versionNumber,
        recipientEmail: payload.delivery.recipientEmail,
        deliveryMode: payload.delivery.deliveryMode,
        summary: `Sent ${params.proposal.proposalNumber} to ${payload.delivery.recipientEmail}.`,
      },
    });

    return payload;
  },

  async revokeDelivery(delivery: ProposalDelivery) {
    const response = await fetch(`/api/proposal-deliveries/${delivery.id}/revoke`, {
      method: "POST",
    });
    const payload = (await response.json().catch(() => null)) as
      | {
          delivery?: ProposalDelivery;
          error?: string;
        }
      | null;

    if (!response.ok || !payload?.delivery) {
      throw new Error(payload?.error || "Unable to revoke the secure proposal link.");
    }

    await proposalDeliveryRepository.update(delivery.id, payload.delivery);
    await auditLogService.record({
      entityType: "proposalDelivery",
      entityId: delivery.id,
      action: "secure-link-revoked",
      details: {
        proposalId: delivery.proposalId,
        versionId: delivery.proposalVersionId,
        recipientEmail: delivery.recipientEmail,
        summary: "Revoked a secure proposal link.",
      },
    });

    return payload.delivery;
  },

  async recordSecureLinkCopied(delivery: ProposalDelivery) {
    await auditLogService.record({
      entityType: "proposalDelivery",
      entityId: delivery.id,
      action: "secure-link-copied",
      details: {
        proposalId: delivery.proposalId,
        versionId: delivery.proposalVersionId,
        recipientEmail: delivery.recipientEmail,
        summary: "Copied a secure proposal link.",
      },
    });
  },
};
