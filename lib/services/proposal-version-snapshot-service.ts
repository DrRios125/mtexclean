import "client-only";

import { clientRepository } from "@/lib/repositories/client-repository";
import { contactRepository } from "@/lib/repositories/contact-repository";
import { locationRepository } from "@/lib/repositories/location-repository";
import { settingsService } from "@/lib/services/settings-service";
import { walkthroughRepository } from "@/lib/repositories/walkthrough-repository";
import type {
  Proposal,
  ProposalPreparedBySnapshot,
  ProposalVersionSourceSnapshot,
} from "@/lib/types/entities";
import { normalizeHexColor } from "@/lib/utils/colors";
import { safeJsonParse } from "@/lib/utils/json";
import {
  createEmptyProposalBrandSnapshot,
  createEmptyProposalPreparedBySnapshot,
} from "@/lib/utils/proposals";
import { nowIso } from "@/lib/utils/dates";

function normalizePreparedBy(
  value?: Partial<ProposalPreparedBySnapshot> | null,
  fallback?: ProposalPreparedBySnapshot | null,
) {
  const defaultValue = createEmptyProposalPreparedBySnapshot();

  return {
    name: value?.name?.trim() || fallback?.name || defaultValue.name,
    email: value?.email?.trim() || fallback?.email || defaultValue.email,
    role: value?.role || fallback?.role || defaultValue.role,
  } satisfies ProposalPreparedBySnapshot;
}

export const proposalVersionSnapshotService = {
  async buildSnapshot(params: {
    proposal: Proposal;
    preparedBy?: Partial<ProposalPreparedBySnapshot> | null;
    fallbackPreparedBy?: ProposalPreparedBySnapshot | null;
  }) {
    const [client, contacts, location, walkthrough, settings, brandColors] =
      await Promise.all([
        clientRepository.findById(params.proposal.clientId),
        contactRepository.listByClient(params.proposal.clientId),
        locationRepository.findById(params.proposal.locationId),
        walkthroughRepository.findById(params.proposal.walkthroughId),
        settingsService.getSettings(),
        settingsService.getBrandColors(),
      ]);

    const brandFallback = createEmptyProposalBrandSnapshot();
    const proposalDefaults = safeJsonParse<{
      coverHeadline?: string;
      introNote?: string;
      guarantees?: string[];
    }>(settings.proposalDefaultsJson, brandFallback.proposalDefaults);

    return {
      capturedAt: nowIso(),
      proposalId: params.proposal.id,
      proposalNumber: params.proposal.proposalNumber,
      client: client
        ? {
            id: client.id,
            companyName: client.companyName,
            currentCleaningProvider: client.currentCleaningProvider,
            referredBy: client.referredBy,
          }
        : null,
      contacts: contacts.map((contact) => ({
        id: contact.id,
        name: contact.name,
        title: contact.title,
        phone: contact.phone,
        email: contact.email,
        isPrimary: contact.isPrimary,
      })),
      location: location
        ? {
            id: location.id,
            serviceAddress: location.serviceAddress,
            billingAddress: location.billingAddress,
            buildingType: location.buildingType,
            squareFootage: location.squareFootage,
          }
        : null,
      walkthrough: walkthrough
        ? {
            id: walkthrough.id,
            status: walkthrough.status,
            conditionOverall: walkthrough.conditionOverall,
            buildingType: walkthrough.buildingType,
            squareFootage: walkthrough.squareFootage,
            frequencyType: walkthrough.frequencyType,
            frequencyCustom: walkthrough.frequencyCustom,
            generalNotes: walkthrough.generalNotes,
            clientFacingNotes: walkthrough.clientFacingNotes,
          }
        : null,
      brand: {
        companyName: settings.companyName.trim() || brandFallback.companyName,
        logoRef: settings.logoRef.trim(),
        footerText: settings.footerText.trim() || brandFallback.footerText,
        senderEmail: settings.senderEmail.trim() || brandFallback.senderEmail,
        brandColors: {
          primary: normalizeHexColor(brandColors.primary, brandFallback.brandColors.primary),
          secondary: normalizeHexColor(
            brandColors.secondary,
            brandFallback.brandColors.secondary,
          ),
        },
        proposalDefaults: {
          coverHeadline:
            proposalDefaults.coverHeadline?.trim() ||
            brandFallback.proposalDefaults.coverHeadline,
          introNote:
            proposalDefaults.introNote?.trim() ||
            brandFallback.proposalDefaults.introNote,
          guarantees:
            proposalDefaults.guarantees?.map((item) => item.trim()).filter(Boolean) ||
            brandFallback.proposalDefaults.guarantees,
        },
      },
      preparedBy: normalizePreparedBy(params.preparedBy, params.fallbackPreparedBy),
    } satisfies ProposalVersionSourceSnapshot;
  },
};
