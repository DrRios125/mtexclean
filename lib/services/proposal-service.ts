import "client-only";

import { auditLogRepository } from "@/lib/repositories/audit-log-repository";
import { clientRepository } from "@/lib/repositories/client-repository";
import { contactRepository } from "@/lib/repositories/contact-repository";
import { locationRepository } from "@/lib/repositories/location-repository";
import { onboardingDetailsRepository } from "@/lib/repositories/onboarding-details-repository";
import { proposalAddOnRepository } from "@/lib/repositories/proposal-addon-repository";
import { proposalDeliveryRepository } from "@/lib/repositories/proposal-delivery-repository";
import { proposalRepository } from "@/lib/repositories/proposal-repository";
import { proposalVersionRepository } from "@/lib/repositories/proposal-version-repository";
import { reminderRepository } from "@/lib/repositories/reminder-repository";
import { serviceLibraryRepository } from "@/lib/repositories/service-library-repository";
import { signatureRepository } from "@/lib/repositories/signature-repository";
import { termsTemplateRepository } from "@/lib/repositories/terms-template-repository";
import { walkthroughAreaRepository } from "@/lib/repositories/walkthrough-area-repository";
import { walkthroughRepository } from "@/lib/repositories/walkthrough-repository";
import { auditLogService } from "@/lib/services/audit-log-service";
import { proposalNumberService } from "@/lib/services/proposal-number-service";
import { proposalVersionService, type ProposalVersionMutationInput } from "@/lib/services/proposal-version-service";
import { storedFileService } from "@/lib/services/stored-file-service";
import { termsTemplateService } from "@/lib/services/terms-template-service";
import type { Proposal, ProposalDetailData, ProposalListItem } from "@/lib/types/entities";
import { nowIso } from "@/lib/utils/dates";
import { createId } from "@/lib/utils/id";
import { safeJsonParse } from "@/lib/utils/json";
import { inferTermsTemplateType } from "@/lib/utils/proposals";

function matchesQuery(value: string, query: string) {
  return value.toLowerCase().includes(query.toLowerCase());
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

function buildTotalSnapshot(monthlyTotal: number | null, oneTimeTotal: number | null) {
  if ((monthlyTotal ?? 0) > 0 && (oneTimeTotal ?? 0) > 0) {
    return `${formatCurrency(monthlyTotal ?? 0)}/mo + ${formatCurrency(oneTimeTotal ?? 0)} one-time`;
  }

  if ((monthlyTotal ?? 0) > 0) {
    return `${formatCurrency(monthlyTotal ?? 0)}/mo`;
  }

  if ((oneTimeTotal ?? 0) > 0) {
    return formatCurrency(oneTimeTotal ?? 0);
  }

  return "No pricing entered";
}

function isExpired(expirationDate: string) {
  if (!expirationDate) {
    return false;
  }

  return expirationDate < new Date().toISOString().slice(0, 10);
}

function isExpiringSoon(expirationDate: string) {
  if (!expirationDate || isExpired(expirationDate)) {
    return false;
  }

  const today = new Date();
  const target = new Date(`${expirationDate}T00:00:00`);
  const days = Math.ceil((target.getTime() - today.getTime()) / 86_400_000);

  return days <= 7;
}

export const proposalService = {
  async listProposals(options?: {
    search?: string;
    status?: string;
    templateType?: string;
    expiration?: "all" | "upcoming" | "expired";
  }): Promise<ProposalListItem[]> {
    const [proposals, clients, locations, versions, reminders] = await Promise.all([
      proposalRepository.list(),
      clientRepository.list(),
      locationRepository.list(),
      proposalVersionRepository.list(),
      reminderRepository.list(),
    ]);

    const versionsById = new Map(versions.map((version) => [version.id, version]));
    const clientLookup = new Map(clients.map((client) => [client.id, client]));
    const locationLookup = new Map(locations.map((location) => [location.id, location]));
    const reminderCounts = reminders.reduce<Record<string, number>>((accumulator, reminder) => {
      accumulator[reminder.proposalId] =
        (accumulator[reminder.proposalId] ?? 0) + (reminder.completed ? 0 : 1);
      return accumulator;
    }, {});

    return proposals
      .map((proposal) => {
        const currentVersion = proposal.currentVersionId
          ? versionsById.get(proposal.currentVersionId) ?? null
          : null;

        return {
          proposal,
          client: clientLookup.get(proposal.clientId) ?? null,
          location: locationLookup.get(proposal.locationId) ?? null,
          currentVersion,
          reminderCount: reminderCounts[proposal.id] ?? 0,
          totalSnapshot: buildTotalSnapshot(
            currentVersion?.monthlyTotal ?? null,
            currentVersion?.oneTimeTotal ?? null,
          ),
          isExpired: currentVersion ? isExpired(currentVersion.expirationDate) : false,
          isExpiringSoon: currentVersion
            ? isExpiringSoon(currentVersion.expirationDate)
            : false,
        } satisfies ProposalListItem;
      })
      .filter((item) => {
        if (options?.status && options.status !== "All" && item.proposal.status !== options.status) {
          return false;
        }

        if (
          options?.templateType &&
          options.templateType !== "All" &&
          item.currentVersion?.templateType !== options.templateType
        ) {
          return false;
        }

        if (options?.expiration === "upcoming" && !item.isExpiringSoon) {
          return false;
        }

        if (options?.expiration === "expired" && !item.isExpired) {
          return false;
        }

        const query = options?.search?.trim().toLowerCase();

        if (!query) {
          return true;
        }

        return [
          item.proposal.proposalNumber,
          item.client?.companyName ?? "",
          item.location?.serviceAddress ?? "",
          item.currentVersion?.templateType ?? "",
          item.totalSnapshot,
        ].some((field) => matchesQuery(field, query));
      });
  },

  async listProposalsByClient(clientId: string) {
    const [proposals, locations, versions, reminders] = await Promise.all([
      proposalRepository.listByClient(clientId),
      locationRepository.list(),
      proposalVersionRepository.list(),
      reminderRepository.list(),
    ]);

    const locationLookup = new Map(locations.map((location) => [location.id, location]));
    const versionsById = new Map(versions.map((version) => [version.id, version]));
    const reminderCounts = reminders.reduce<Record<string, number>>((accumulator, reminder) => {
      accumulator[reminder.proposalId] =
        (accumulator[reminder.proposalId] ?? 0) + (reminder.completed ? 0 : 1);
      return accumulator;
    }, {});

    return proposals.map((proposal) => {
      const currentVersion = proposal.currentVersionId
        ? versionsById.get(proposal.currentVersionId) ?? null
        : null;

      return {
        proposal,
        location: locationLookup.get(proposal.locationId) ?? null,
        currentVersion,
        reminderCount: reminderCounts[proposal.id] ?? 0,
        totalSnapshot: buildTotalSnapshot(
          currentVersion?.monthlyTotal ?? null,
          currentVersion?.oneTimeTotal ?? null,
        ),
      };
    });
  },

  async getProposalByWalkthroughId(walkthroughId: string) {
    const proposals = await proposalRepository.listByWalkthrough(walkthroughId);
    return proposals[0] ?? null;
  },

  async getProposalById(id: string) {
    return proposalRepository.findById(id);
  },

  async getProposalDetail(id: string): Promise<ProposalDetailData | null> {
    const proposal = await proposalRepository.findById(id);

    if (!proposal) {
      return null;
    }

    const versions = await proposalVersionRepository.listByProposal(proposal.id);
    const [client, contacts, location, walkthrough, walkthroughAreas, addOns, reminders, termsTemplates, serviceLibrary, deliveries, signatures, onboardingDetails, recent] =
      await Promise.all([
        clientRepository.findById(proposal.clientId),
        contactRepository.listByClient(proposal.clientId),
        locationRepository.findById(proposal.locationId),
        walkthroughRepository.findById(proposal.walkthroughId),
        walkthroughAreaRepository.listByWalkthrough(proposal.walkthroughId),
        proposalAddOnRepository.listByProposalVersions(versions.map((version) => version.id)),
        reminderRepository.listByProposal(proposal.id),
        termsTemplateRepository.list(),
        serviceLibraryRepository.list(),
        proposalDeliveryRepository.listByProposal(proposal.id),
        signatureRepository.listByProposal(proposal.id),
        onboardingDetailsRepository.listByProposal(proposal.id),
        auditLogRepository.listRecent(120),
      ]);

    const addOnsByVersionId = addOns.reduce<Record<string, typeof addOns>>((accumulator, addOn) => {
      const collection = accumulator[addOn.proposalVersionId] ?? [];
      collection.push(addOn);
      accumulator[addOn.proposalVersionId] = collection;
      return accumulator;
    }, {});
    const deliveriesByVersionId = deliveries.reduce<Record<string, typeof deliveries>>(
      (accumulator, delivery) => {
        const collection = accumulator[delivery.proposalVersionId] ?? [];
        collection.push(delivery);
        accumulator[delivery.proposalVersionId] = collection;
        return accumulator;
      },
      {},
    );
    const recentActivity = recent
      .filter((entry) => {
        if (entry.entityId === proposal.id) {
          return true;
        }

        const details = safeJsonParse<{ proposalId?: string }>(entry.detailsJson, {});
        return details.proposalId === proposal.id;
      })
      .slice(0, 12);
    const signaturesByVersionId = signatures.reduce<Record<string, typeof signatures>>(
      (accumulator, signature) => {
        const collection = accumulator[signature.proposalVersionId] ?? [];
        collection.push(signature);
        accumulator[signature.proposalVersionId] = collection;
        return accumulator;
      },
      {},
    );
    const onboardingByVersionId = onboardingDetails.reduce<
      Record<string, typeof onboardingDetails>
    >((accumulator, detailItem) => {
      const collection = accumulator[detailItem.proposalVersionId] ?? [];
      collection.push(detailItem);
      accumulator[detailItem.proposalVersionId] = collection;
      return accumulator;
    }, {});

    return {
      proposal,
      client: client ?? null,
      contacts,
      location: location ?? null,
      walkthrough: walkthrough ?? null,
      walkthroughAreas,
      versions,
      addOnsByVersionId,
      reminders,
      termsTemplates,
      serviceLibrary,
      deliveriesByVersionId,
      signaturesByVersionId,
      onboardingByVersionId,
      recentActivity,
    };
  },

  async createProposalFromWalkthrough(params: {
    walkthroughId: string;
    force?: boolean;
  }) {
    const walkthrough = await walkthroughRepository.findById(params.walkthroughId);

    if (!walkthrough) {
      throw new Error("Walkthrough not found.");
    }

    const existingProposal = walkthrough.proposalDraftId
      ? await proposalRepository.findById(walkthrough.proposalDraftId)
      : await this.getProposalByWalkthroughId(params.walkthroughId);

    if (existingProposal) {
      return { proposal: existingProposal, created: false };
    }

    if (walkthrough.status !== "Ready for Proposal" && !params.force) {
      throw new Error("This walkthrough is not marked ready for proposal.");
    }

    const [client, location, walkthroughAreas, serviceLibrary] = await Promise.all([
      clientRepository.findById(walkthrough.clientId),
      locationRepository.findById(walkthrough.locationId),
      walkthroughAreaRepository.listByWalkthrough(walkthrough.id),
      serviceLibraryRepository.list(),
    ]);

    if (!client || !location) {
      throw new Error("Walkthrough client or location is missing.");
    }

    const timestamp = nowIso();
    const proposal: Proposal = {
      id: createId("proposal"),
      proposalNumber: await proposalNumberService.getNextProposalNumber(),
      clientId: client.id,
      locationId: location.id,
      walkthroughId: walkthrough.id,
      currentVersionId: "",
      status: "Draft",
      lostReasonNote: "",
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    const defaultTermsTemplate = await termsTemplateService.getDefaultTemplateByType(
      inferTermsTemplateType("", walkthrough.frequencyType),
    );
    const initialVersion = await proposalVersionService.buildInitialVersionData({
      proposal,
      walkthrough,
      areas: walkthroughAreas,
      serviceLibrary,
      termsTemplate: defaultTermsTemplate,
    });

    proposal.currentVersionId = initialVersion.version.id;

    await proposalRepository.create(proposal);
    await proposalVersionRepository.create(initialVersion.version);
    await proposalAddOnRepository.replaceForProposalVersion(
      initialVersion.version.id,
      initialVersion.addOns,
    );
    await walkthroughRepository.update(walkthrough.id, {
      proposalDraftId: proposal.id,
      updatedAt: nowIso(),
    });
    await auditLogService.record({
      entityType: "proposal",
      entityId: proposal.id,
      action: "created",
      details: {
        clientId: proposal.clientId,
        locationId: proposal.locationId,
        walkthroughId: proposal.walkthroughId,
        proposalId: proposal.id,
        proposalNumber: proposal.proposalNumber,
        versionId: initialVersion.version.id,
        versionNumber: 1,
        status: proposal.status,
        summary: `Created proposal ${proposal.proposalNumber} from walkthrough`,
        priceSnapshot: initialVersion.summary.totalSnapshot,
      },
    });

    return { proposal, created: true };
  },

  async saveDraft(
    proposalId: string,
    versionId: string,
    input: ProposalVersionMutationInput,
  ) {
    const proposal = await proposalRepository.findById(proposalId);

    if (!proposal) {
      throw new Error("Proposal not found.");
    }

    return proposalVersionService.saveVersion(proposal, versionId, input);
  },

  async duplicateCurrentVersion(proposalId: string, sourceVersionId: string) {
    const proposal = await proposalRepository.findById(proposalId);

    if (!proposal) {
      throw new Error("Proposal not found.");
    }

    return proposalVersionService.duplicateVersion(proposal, sourceVersionId);
  },

  async lockVersion(proposalId: string, versionId: string) {
    const proposal = await proposalRepository.findById(proposalId);

    if (!proposal) {
      throw new Error("Proposal not found.");
    }

    return proposalVersionService.lockVersion(proposal, versionId);
  },

  async deleteByClient(clientId: string) {
    const proposals = await proposalRepository.listByClient(clientId);

    for (const proposal of proposals) {
      const versions = await proposalVersionRepository.listByProposal(proposal.id);
      await proposalAddOnRepository.deleteByProposalVersions(
        versions.map((version) => version.id),
      );
      await signatureRepository.deleteByProposalVersions(versions.map((version) => version.id));
      await onboardingDetailsRepository.deleteByProposalVersions(
        versions.map((version) => version.id),
      );
      await storedFileService.deleteByProposalVersions(versions.map((version) => version.id));
      await reminderRepository.deleteByProposal(proposal.id);
      await proposalVersionRepository.deleteByProposal(proposal.id);
    }

    await proposalRepository.deleteByClient(clientId);
  },

  async deleteByLocation(locationId: string) {
    const proposals = (await proposalRepository.list()).filter(
      (proposal) => proposal.locationId === locationId,
    );

    for (const proposal of proposals) {
      const versions = await proposalVersionRepository.listByProposal(proposal.id);
      await proposalAddOnRepository.deleteByProposalVersions(
        versions.map((version) => version.id),
      );
      await signatureRepository.deleteByProposalVersions(versions.map((version) => version.id));
      await onboardingDetailsRepository.deleteByProposalVersions(
        versions.map((version) => version.id),
      );
      await storedFileService.deleteByProposalVersions(versions.map((version) => version.id));
      await reminderRepository.deleteByProposal(proposal.id);
      await proposalVersionRepository.deleteByProposal(proposal.id);
    }

    await proposalRepository.deleteByLocation(locationId);
  },
};
