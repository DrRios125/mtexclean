import "client-only";

import type { ProposalFollowupCandidate, ProposalFollowupRunResult } from "@/lib/automation/followupTypes";
import { proposalDeliveryRepository } from "@/lib/repositories/proposal-delivery-repository";
import { proposalRepository } from "@/lib/repositories/proposal-repository";
import { proposalVersionRepository } from "@/lib/repositories/proposal-version-repository";
import { reminderRepository } from "@/lib/repositories/reminder-repository";
import { settingsService } from "@/lib/services/settings-service";
import { reminderService } from "@/lib/services/reminder-service";
import { auditLogService } from "@/lib/services/audit-log-service";
import { formatDate } from "@/lib/utils/dates";

function todayDate() {
  return new Date().toISOString().slice(0, 10);
}

function daysBetween(start: string, end: string) {
  const startValue = new Date(start).getTime();
  const endValue = new Date(end).getTime();
  return Math.floor((endValue - startValue) / 86_400_000);
}

function formatEventDate(value: string) {
  return value ? formatDate(value.includes("T") ? value.slice(0, 10) : value) : "recently";
}

function dueDateFromOffset(days: number) {
  const due = new Date();
  due.setDate(due.getDate() + days);
  return due.toISOString().slice(0, 10);
}

export const proposalFollowupService = {
  async runAutomation(params?: { proposalId?: string }): Promise<ProposalFollowupRunResult> {
    const [deliverySettings, proposals, versions, deliveries, reminders] = await Promise.all([
      settingsService.getDeliverySettings(),
      proposalRepository.list(),
      proposalVersionRepository.list(),
      proposalDeliveryRepository.list(),
      reminderRepository.list(),
    ]);

    const relevantProposals = params?.proposalId
      ? proposals.filter((proposal) => proposal.id === params.proposalId)
      : proposals;

    if (!deliverySettings.autoFollowupEnabled) {
      return {
        createdCount: 0,
        skippedCount: 0,
        candidates: [],
      };
    }

    const versionsById = new Map(versions.map((version) => [version.id, version]));
    const proposalScopedDeliveries = params?.proposalId
      ? deliveries.filter((delivery) => delivery.proposalId === params.proposalId)
      : deliveries;
    const deliveriesByVersionId = proposalScopedDeliveries.reduce<Record<string, typeof proposalScopedDeliveries>>(
      (accumulator, delivery) => {
        const collection = accumulator[delivery.proposalVersionId] ?? [];
        collection.push(delivery);
        accumulator[delivery.proposalVersionId] = collection;
        return accumulator;
      },
      {},
    );
    const existingReminderNotes = new Set(reminders.map((reminder) => reminder.note.trim()));
    const candidates: ProposalFollowupCandidate[] = [];
    const today = todayDate();

    for (const proposal of relevantProposals) {
      const version = proposal.currentVersionId
        ? versionsById.get(proposal.currentVersionId) ?? null
        : null;

      if (!version) {
        continue;
      }

      if (proposal.status === "Signed" || proposal.status === "Scheduled" || proposal.status === "Lost") {
        continue;
      }

      const versionDeliveries = (deliveriesByVersionId[version.id] ?? []).sort((left, right) =>
        right.updatedAt.localeCompare(left.updatedAt),
      );
      const latestViewedDelivery = versionDeliveries.find((delivery) => delivery.viewedAt);
      const sentAgeDays =
        version.sentAt && version.sentAt.length > 0
          ? daysBetween(version.sentAt.slice(0, 10), today)
          : -1;
      const viewedAgeDays =
        latestViewedDelivery?.viewedAt && latestViewedDelivery.viewedAt.length > 0
          ? daysBetween(latestViewedDelivery.viewedAt.slice(0, 10), today)
          : -1;
      const daysUntilExpiration = version.expirationDate
        ? daysBetween(today, version.expirationDate)
        : Number.POSITIVE_INFINITY;

      if (version.sentAt && sentAgeDays >= deliverySettings.sentFollowupDays) {
        candidates.push({
          proposalId: proposal.id,
          proposalNumber: proposal.proposalNumber,
          proposalVersionId: version.id,
          versionNumber: version.versionNumber,
          kind: "sent-unsigned",
          dueDate: today,
          note: `Auto follow-up: Proposal ${proposal.proposalNumber} version ${version.versionNumber} was sent on ${formatEventDate(version.sentAt)} and is still unsigned.`,
        });
      }

      if (
        Number.isFinite(daysUntilExpiration) &&
        daysUntilExpiration >= 0 &&
        daysUntilExpiration <= deliverySettings.expirationWarningDays
      ) {
        candidates.push({
          proposalId: proposal.id,
          proposalNumber: proposal.proposalNumber,
          proposalVersionId: version.id,
          versionNumber: version.versionNumber,
          kind: "expiring-soon",
          dueDate: version.expirationDate || today,
          note: `Auto follow-up: Proposal ${proposal.proposalNumber} version ${version.versionNumber} expires on ${formatEventDate(version.expirationDate)}.`,
        });
      }

      if (
        latestViewedDelivery?.viewedAt &&
        viewedAgeDays >= deliverySettings.viewedFollowupDays
      ) {
        candidates.push({
          proposalId: proposal.id,
          proposalNumber: proposal.proposalNumber,
          proposalVersionId: version.id,
          versionNumber: version.versionNumber,
          kind: "viewed-unsigned",
          dueDate: dueDateFromOffset(0),
          note: `Auto follow-up: Proposal ${proposal.proposalNumber} version ${version.versionNumber} was viewed on ${formatEventDate(latestViewedDelivery.viewedAt)} but has not been signed.`,
        });
      }
    }

    let createdCount = 0;
    let skippedCount = 0;

    for (const candidate of candidates) {
      if (existingReminderNotes.has(candidate.note)) {
        skippedCount += 1;
        continue;
      }

      await reminderService.createReminder({
        proposalId: candidate.proposalId,
        dueDate: candidate.dueDate,
        note: candidate.note,
      });
      existingReminderNotes.add(candidate.note);
      createdCount += 1;

      await auditLogService.record({
        entityType: "proposal",
        entityId: candidate.proposalId,
        action: "followup-reminder-auto-created",
        details: {
          proposalId: candidate.proposalId,
          proposalNumber: candidate.proposalNumber,
          versionId: candidate.proposalVersionId,
          versionNumber: candidate.versionNumber,
          kind: candidate.kind,
          summary: `Created an automated follow-up reminder for ${candidate.proposalNumber}.`,
        },
      });
    }

    return {
      createdCount,
      skippedCount,
      candidates,
    };
  },
};
