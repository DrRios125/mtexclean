import "client-only";

import { clientRepository } from "@/lib/repositories/client-repository";
import { contactRepository } from "@/lib/repositories/contact-repository";
import { locationRepository } from "@/lib/repositories/location-repository";
import { proposalDeliveryRepository } from "@/lib/repositories/proposal-delivery-repository";
import { proposalRepository } from "@/lib/repositories/proposal-repository";
import { proposalVersionRepository } from "@/lib/repositories/proposal-version-repository";
import { reminderRepository } from "@/lib/repositories/reminder-repository";
import { walkthroughRepository } from "@/lib/repositories/walkthrough-repository";
import { auditLogService } from "@/lib/services/audit-log-service";

function isExpiringSoon(expirationDate: string) {
  if (!expirationDate) {
    return false;
  }

  const today = new Date();
  const target = new Date(`${expirationDate}T00:00:00`);
  const days = Math.ceil((target.getTime() - today.getTime()) / 86_400_000);

  return days >= 0 && days <= 7;
}

function daysSinceDate(date: string) {
  const today = new Date();
  const target = new Date(`${date}T00:00:00`);
  return Math.floor((today.getTime() - target.getTime()) / 86_400_000);
}

export const dashboardService = {
  async getDashboardData() {
    const [clients, contacts, locations, walkthroughs, proposals, versions, deliveries, reminders, recentActivity] =
      await Promise.all([
        clientRepository.list(),
        contactRepository.list(),
        locationRepository.list(),
        walkthroughRepository.list(),
        proposalRepository.list(),
        proposalVersionRepository.list(),
        proposalDeliveryRepository.list(),
        reminderRepository.list(),
        auditLogService.listRecent(8),
      ]);

    const versionsById = new Map(versions.map((version) => [version.id, version]));
    const viewedUnsignedProposals = proposals.filter((proposal) => {
      const currentVersion = proposal.currentVersionId
        ? versionsById.get(proposal.currentVersionId)
        : null;

      if (!currentVersion || proposal.status === "Signed" || proposal.status === "Scheduled" || proposal.status === "Lost") {
        return false;
      }

      return deliveries.some(
        (delivery) =>
          delivery.proposalVersionId === currentVersion.id && Boolean(delivery.viewedAt),
      );
    }).length;
    const recentlySignedProposals = proposals.filter((proposal) => {
      const currentVersion = proposal.currentVersionId
        ? versionsById.get(proposal.currentVersionId)
        : null;

      if (!currentVersion?.signedAt) {
        return false;
      }

      return daysSinceDate(currentVersion.signedAt.slice(0, 10)) <= 7;
    }).length;
    const expiringProposals = proposals.filter((proposal) => {
      const currentVersion = proposal.currentVersionId
        ? versionsById.get(proposal.currentVersionId)
        : null;

      return currentVersion ? isExpiringSoon(currentVersion.expirationDate) : false;
    }).length;

    return {
      totalClients: clients.length,
      totalContacts: contacts.length,
      totalLocations: locations.length,
      totalWalkthroughs: walkthroughs.length,
      totalProposals: proposals.length,
      pendingReminders: reminders.filter((reminder) => !reminder.completed).length,
      expiringProposals,
      viewedUnsignedProposals,
      recentlySignedProposals,
      recentActivity,
    };
  },
};
