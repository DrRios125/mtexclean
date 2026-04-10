import "client-only";

import { proposalRepository } from "@/lib/repositories/proposal-repository";
import { proposalVersionRepository } from "@/lib/repositories/proposal-version-repository";
import { auditLogService } from "@/lib/services/audit-log-service";
import type {
  Proposal,
  ProposalStatus,
  ProposalStatusValidation,
  ProposalVersion,
} from "@/lib/types/entities";
import { nowIso } from "@/lib/utils/dates";
import { hasMeaningfulScopeContent } from "@/lib/utils/proposal-storage";

function hasPricing(version: ProposalVersion) {
  return (
    (version.basePrice ?? 0) > 0 ||
    (version.oneTimePrice ?? 0) > 0 ||
    (version.startupFee ?? 0) > 0 ||
    (version.consumablesCharge ?? 0) > 0 ||
    (version.addOnsTotal ?? 0) > 0
  );
}

export const proposalStatusService = {
  validateStatusChange(
    proposal: Proposal,
    version: ProposalVersion | null,
    nextStatus: ProposalStatus,
  ): ProposalStatusValidation {
    if (nextStatus === "Signed") {
      return {
        canTransition: false,
        checklist: [
          {
            id: "signature-workflow",
            label: "Use the signing workflow to mark a proposal signed",
            satisfied: false,
          },
        ],
      };
    }

    if (nextStatus !== "Sent") {
      return {
        canTransition: true,
        checklist: [
          {
            id: "manual-transition",
            label: `Manual status change to ${nextStatus}`,
            satisfied: true,
          },
        ],
      };
    }

    const checklist = [
      {
        id: "current-version",
        label: "Proposal has a current version",
        satisfied: Boolean(version),
      },
      {
        id: "expiration-date",
        label: "Expiration date is set",
        satisfied: Boolean(version?.expirationDate),
      },
      {
        id: "scope-content",
        label: "Scope content exists",
        satisfied: version ? hasMeaningfulScopeContent(version) : false,
      },
      {
        id: "pricing-content",
        label: "Pricing content exists",
        satisfied: version ? hasPricing(version) : false,
      },
      {
        id: "terms-snapshot",
        label: "Terms snapshot exists",
        satisfied: Boolean(version?.termsBodySnapshot.trim()),
      },
    ];

    return {
      canTransition: checklist.every((item) => item.satisfied),
      checklist,
    };
  },

  async changeStatus(
    proposalId: string,
    nextStatus: ProposalStatus,
    lostReasonNote = "",
  ) {
    const proposal = await proposalRepository.findById(proposalId);

    if (!proposal) {
      throw new Error("Proposal not found.");
    }

    const currentVersion = proposal.currentVersionId
      ? await proposalVersionRepository.findById(proposal.currentVersionId)
      : null;
    const validation = this.validateStatusChange(proposal, currentVersion ?? null, nextStatus);

    if (!validation.canTransition) {
      throw new Error(
        nextStatus === "Signed"
          ? "Use the tablet signing workflow to mark this proposal signed."
          : "Complete the proposal draft before marking it sent.",
      );
    }

    const timestamp = nowIso();
    await proposalRepository.update(proposal.id, {
      status: nextStatus,
      lostReasonNote: nextStatus === "Lost" ? lostReasonNote.trim() : "",
      updatedAt: timestamp,
    });

    if (currentVersion) {
      if (nextStatus === "Sent" && !currentVersion.sentAt) {
        await proposalVersionRepository.update(currentVersion.id, {
          sentAt: timestamp,
          updatedAt: timestamp,
        });
      }
    }

    await auditLogService.record({
      entityType: "proposal",
      entityId: proposal.id,
      action: "status-changed",
      details: {
        clientId: proposal.clientId,
        locationId: proposal.locationId,
        proposalId: proposal.id,
        proposalNumber: proposal.proposalNumber,
        status: nextStatus,
        summary:
          nextStatus === "Lost"
            ? `Marked proposal ${proposal.proposalNumber} as lost`
            : `Changed proposal ${proposal.proposalNumber} to ${nextStatus}`,
        description: nextStatus === "Lost" ? lostReasonNote.trim() : undefined,
      },
    });

    return validation;
  },
};
