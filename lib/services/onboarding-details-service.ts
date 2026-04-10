import "client-only";

import { onboardingDetailsRepository } from "@/lib/repositories/onboarding-details-repository";
import { auditLogService } from "@/lib/services/audit-log-service";
import type { OnboardingDetails, Proposal, ProposalVersion } from "@/lib/types/entities";
import { nowIso } from "@/lib/utils/dates";
import { createId } from "@/lib/utils/id";

export const onboardingDetailsService = {
  async saveForProposalVersion(params: {
    proposal: Proposal;
    version: ProposalVersion;
    preferredStartDate: string;
    alarmEntryNotes: string;
    specialInstructions: string;
  }) {
    const existing = (await onboardingDetailsRepository.listByProposalVersion(params.version.id))[0];
    const timestamp = nowIso();
    const detail: OnboardingDetails = {
      id: existing?.id ?? createId("onboarding"),
      proposalId: params.proposal.id,
      proposalVersionId: params.version.id,
      preferredStartDate: params.preferredStartDate,
      alarmEntryNotes: params.alarmEntryNotes.trim(),
      specialInstructions: params.specialInstructions.trim(),
      createdAt: existing?.createdAt ?? timestamp,
      updatedAt: timestamp,
    };

    if (existing) {
      await onboardingDetailsRepository.update(existing.id, detail);
    } else {
      await onboardingDetailsRepository.create(detail);
    }

    await auditLogService.record({
      entityType: "proposal",
      entityId: params.proposal.id,
      action: "onboarding-saved",
      details: {
        proposalId: params.proposal.id,
        proposalNumber: params.proposal.proposalNumber,
        versionId: params.version.id,
        versionNumber: params.version.versionNumber,
        clientId: params.proposal.clientId,
        locationId: params.proposal.locationId,
        summary: `Saved onboarding details for ${params.proposal.proposalNumber} version ${params.version.versionNumber}`,
      },
    });

    return detail;
  },
};
