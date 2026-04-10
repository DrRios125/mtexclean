import "client-only";

import { clientRepository } from "@/lib/repositories/client-repository";
import { contactRepository } from "@/lib/repositories/contact-repository";
import { locationRepository } from "@/lib/repositories/location-repository";
import { walkthroughAreaRepository } from "@/lib/repositories/walkthrough-area-repository";
import { walkthroughRepository } from "@/lib/repositories/walkthrough-repository";
import { auditLogService } from "@/lib/services/audit-log-service";
import { manualQuoteService } from "@/lib/services/manual-quote-service";
import { pricingAssistantService } from "@/lib/services/pricing-assistant-service";
import { walkthroughReadinessService } from "@/lib/services/walkthrough-readiness-service";
import type {
  PricingAssistantSnapshot,
  Walkthrough,
  WalkthroughArea,
  WalkthroughAreaType,
  WalkthroughCondition,
  WalkthroughDetailData,
  WalkthroughFrequency,
  WalkthroughPricingDraft,
  WalkthroughStatus,
} from "@/lib/types/entities";
import { nowIso } from "@/lib/utils/dates";
import { createId } from "@/lib/utils/id";
import {
  parseWalkthroughAssistantSnapshot,
  parseWalkthroughPricingDraft,
} from "@/lib/utils/walkthrough-storage";
import {
  serializePricingAssistantSnapshot,
  serializePricingDraft,
} from "@/lib/utils/walkthroughs";

export interface WalkthroughMutationInput {
  clientId: string;
  locationId: string;
  proposalDraftId: string;
  conditionOverall: WalkthroughCondition | "";
  buildingType: string;
  squareFootage: number | null;
  currentCleaningProvider: string;
  referredBy: string;
  frequencyType: WalkthroughFrequency | "";
  frequencyCustom: string;
  generalNotes: string;
  internalNotes: string;
  clientFacingNotes: string;
  pricingNotes: string;
  pricingDraft: WalkthroughPricingDraft;
  areas: Array<{
    id?: string;
    areaType: WalkthroughAreaType;
    count: number | null;
    floorType: string;
    notes: string;
  }>;
}

function matchesQuery(value: string, query: string) {
  return value.toLowerCase().includes(query.toLowerCase());
}

async function buildAssistantSnapshot(
  input: WalkthroughMutationInput,
): Promise<PricingAssistantSnapshot> {
  const tempAreas: WalkthroughArea[] = input.areas.map((area, index) => ({
    id: area.id ?? `transient-area-${index}`,
    walkthroughId: "transient",
    areaType: area.areaType,
    count: area.count,
    floorType: area.floorType.trim(),
    notes: area.notes.trim(),
    createdAt: nowIso(),
    updatedAt: nowIso(),
  }));

  return pricingAssistantService.buildAssistantSnapshot({
    buildingType: input.buildingType,
    squareFootage: input.squareFootage,
    conditionOverall: input.conditionOverall,
    frequencyType: input.frequencyType,
    pricingNotes: input.pricingNotes,
    generalNotes: input.generalNotes,
    internalNotes: input.internalNotes,
    clientFacingNotes: input.clientFacingNotes,
    areas: tempAreas,
  });
}

function buildWalkthroughRecord(params: {
  id: string;
  createdAt: string;
  status: WalkthroughStatus;
  assistantSnapshot: PricingAssistantSnapshot;
  input: WalkthroughMutationInput;
}): Walkthrough {
  const timestamp = nowIso();

  return {
    id: params.id,
    clientId: params.input.clientId.trim(),
    locationId: params.input.locationId.trim(),
    proposalDraftId: params.input.proposalDraftId.trim(),
    status: params.status,
    conditionOverall: params.input.conditionOverall,
    buildingType: params.input.buildingType.trim(),
    squareFootage: params.input.squareFootage,
    currentCleaningProvider: params.input.currentCleaningProvider.trim(),
    referredBy: params.input.referredBy.trim(),
    frequencyType: params.input.frequencyType,
    frequencyCustom: params.input.frequencyCustom.trim(),
    generalNotes: params.input.generalNotes.trim(),
    internalNotes: params.input.internalNotes.trim(),
    clientFacingNotes: params.input.clientFacingNotes.trim(),
    pricingNotes: params.input.pricingNotes.trim(),
    pricingDraftJson: serializePricingDraft(params.input.pricingDraft),
    pricingAssistantJson: serializePricingAssistantSnapshot(params.assistantSnapshot),
    createdAt: params.createdAt,
    updatedAt: timestamp,
  };
}

function buildAreaRecords(
  walkthroughId: string,
  areas: WalkthroughMutationInput["areas"],
  existingCreatedAtById = new Map<string, string>(),
): WalkthroughArea[] {
  const timestamp = nowIso();

  return areas.map((area) => ({
    id: area.id && !area.id.startsWith("seed-area-") ? area.id : createId("walkthrough-area"),
    walkthroughId,
    areaType: area.areaType,
    count: area.count,
    floorType: area.floorType.trim(),
    notes: area.notes.trim(),
    createdAt:
      (area.id ? existingCreatedAtById.get(area.id) : undefined) ?? timestamp,
    updatedAt: timestamp,
  }));
}

async function upsertWalkthrough(
  input: WalkthroughMutationInput,
  status: WalkthroughStatus,
  walkthroughId?: string,
) {
  const [client, location] = await Promise.all([
    clientRepository.findById(input.clientId),
    locationRepository.findById(input.locationId),
  ]);

  if (!client || !location) {
    throw new Error("Choose a valid client and location before saving.");
  }

  const assistantSnapshot = await buildAssistantSnapshot(input);

  if (walkthroughId) {
    const existing = await walkthroughRepository.findById(walkthroughId);

    if (!existing) {
      throw new Error("Walkthrough not found.");
    }

    const existingAreas = await walkthroughAreaRepository.listByWalkthrough(walkthroughId);
    const createdAtById = new Map(
      existingAreas.map((area) => [area.id, area.createdAt]),
    );
    const updatedWalkthrough = buildWalkthroughRecord({
      id: walkthroughId,
      createdAt: existing.createdAt,
      status,
      assistantSnapshot,
      input,
    });

    const nextAreas = buildAreaRecords(walkthroughId, input.areas, createdAtById);
    await walkthroughRepository.update(walkthroughId, updatedWalkthrough);
    await walkthroughAreaRepository.replaceForWalkthrough(walkthroughId, nextAreas);

    const priceSnapshot = manualQuoteService.buildSummary(
      input.pricingDraft,
      assistantSnapshot,
    ).priceSnapshot;

    await auditLogService.record({
      entityType: "walkthrough",
      entityId: walkthroughId,
      action: status === "Ready for Proposal" ? "marked-ready" : "updated",
      details: {
        clientId: client.id,
        locationId: location.id,
        walkthroughId,
        status,
        summary:
          status === "Ready for Proposal"
            ? `Marked walkthrough ready for proposal for ${client.companyName}`
            : `Updated walkthrough for ${client.companyName}`,
        companyName: client.companyName,
        priceSnapshot,
      },
    });

    return { walkthrough: updatedWalkthrough, areas: nextAreas, assistantSnapshot };
  }

  const id = createId("walkthrough");
  const createdAt = nowIso();
  const walkthrough = buildWalkthroughRecord({
    id,
    createdAt,
    status,
    assistantSnapshot,
    input,
  });
  const areas = buildAreaRecords(id, input.areas);

  await walkthroughRepository.create(walkthrough);
  await walkthroughAreaRepository.replaceForWalkthrough(id, areas);

  const priceSnapshot = manualQuoteService.buildSummary(
    input.pricingDraft,
    assistantSnapshot,
  ).priceSnapshot;

  await auditLogService.record({
    entityType: "walkthrough",
    entityId: id,
    action: status === "Ready for Proposal" ? "marked-ready" : "created",
    details: {
      clientId: client.id,
      locationId: location.id,
      walkthroughId: id,
      status,
      summary:
        status === "Ready for Proposal"
          ? `Created ready walkthrough for ${client.companyName}`
          : `Created walkthrough draft for ${client.companyName}`,
      companyName: client.companyName,
      priceSnapshot,
    },
  });

  return { walkthrough, areas, assistantSnapshot };
}

export const walkthroughService = {
  async listWalkthroughs(options?: {
    search?: string;
    status?: WalkthroughStatus | "All";
  }) {
    const [walkthroughs, clients, locations] = await Promise.all([
      walkthroughRepository.list(),
      clientRepository.list(),
      locationRepository.list(),
    ]);

    const clientLookup = new Map(clients.map((client) => [client.id, client]));
    const locationLookup = new Map(locations.map((location) => [location.id, location]));

    const items = walkthroughs.map((walkthrough) => {
      const assistant = parseWalkthroughAssistantSnapshot(walkthrough);
      const pricingDraft = parseWalkthroughPricingDraft(walkthrough);

      return {
        ...walkthrough,
        client: clientLookup.get(walkthrough.clientId) ?? null,
        location: locationLookup.get(walkthrough.locationId) ?? null,
        assistant,
        pricingDraft,
        priceSummary: manualQuoteService.buildSummary(pricingDraft, assistant),
      };
    });

    return items.filter((item) => {
      const statusMatches =
        !options?.status ||
        options.status === "All" ||
        item.status === options.status;

      if (!statusMatches) {
        return false;
      }

      const query = options?.search?.trim().toLowerCase();

      if (!query) {
        return true;
      }

      return [
        item.client?.companyName ?? "",
        item.location?.serviceAddress ?? "",
        item.buildingType,
        item.generalNotes,
        item.clientFacingNotes,
        item.priceSummary.priceSnapshot,
      ].some((field) => matchesQuery(field, query));
    });
  },

  async listWalkthroughsByClient(clientId: string) {
    const [walkthroughs, locations] = await Promise.all([
      walkthroughRepository.listByClient(clientId),
      locationRepository.list(),
    ]);
    const locationLookup = new Map(locations.map((location) => [location.id, location]));

    return walkthroughs.map((walkthrough) => {
      const assistant = parseWalkthroughAssistantSnapshot(walkthrough);
      const pricingDraft = parseWalkthroughPricingDraft(walkthrough);

      return {
        ...walkthrough,
        location: locationLookup.get(walkthrough.locationId) ?? null,
        assistant,
        priceSummary: manualQuoteService.buildSummary(pricingDraft, assistant),
      };
    });
  },

  async getWalkthroughById(id: string) {
    return walkthroughRepository.findById(id);
  },

  async getWalkthroughDetail(id: string): Promise<WalkthroughDetailData | null> {
    const walkthrough = await walkthroughRepository.findById(id);

    if (!walkthrough) {
      return null;
    }

    const [client, contacts, location, areas] = await Promise.all([
      clientRepository.findById(walkthrough.clientId),
      contactRepository.listByClient(walkthrough.clientId),
      locationRepository.findById(walkthrough.locationId),
      walkthroughAreaRepository.listByWalkthrough(id),
    ]);

    return {
      walkthrough,
      client: client ?? null,
      contacts,
      location: location ?? null,
      areas,
    };
  },

  async saveDraft(input: WalkthroughMutationInput, walkthroughId?: string) {
    return upsertWalkthrough(input, "Draft", walkthroughId);
  },

  async markReadyForProposal(input: WalkthroughMutationInput, walkthroughId?: string) {
    const readiness = walkthroughReadinessService.evaluate({
      clientId: input.clientId,
      locationId: input.locationId,
      conditionOverall: input.conditionOverall,
      frequencyType: input.frequencyType,
      frequencyCustom: input.frequencyCustom,
      generalNotes: input.generalNotes,
      areas: input.areas.map((area, index) => ({
        id: area.id ?? `readiness-area-${index}`,
        walkthroughId: walkthroughId ?? "pending",
        areaType: area.areaType,
        count: area.count,
        floorType: area.floorType,
        notes: area.notes,
        createdAt: "",
        updatedAt: "",
      })),
      pricingDraft: input.pricingDraft,
    });

    if (!readiness.isReady) {
      throw new Error("Complete the readiness checklist before marking ready.");
    }

    return upsertWalkthrough(input, "Ready for Proposal", walkthroughId);
  },

  async deleteWalkthrough(id: string) {
    const walkthrough = await walkthroughRepository.findById(id);

    if (!walkthrough) {
      return;
    }

    const client = await clientRepository.findById(walkthrough.clientId);
    await walkthroughAreaRepository.deleteByWalkthrough(id);
    await walkthroughRepository.delete(id);

    await auditLogService.record({
      entityType: "walkthrough",
      entityId: id,
      action: "deleted",
      details: {
        clientId: walkthrough.clientId,
        locationId: walkthrough.locationId,
        walkthroughId: id,
        summary: `Deleted walkthrough for ${client?.companyName ?? "client"}`,
        companyName: client?.companyName,
      },
    });
  },

  async deleteByClient(clientId: string) {
    const walkthroughs = await walkthroughRepository.listByClient(clientId);
    await walkthroughAreaRepository.deleteByWalkthroughs(
      walkthroughs.map((walkthrough) => walkthrough.id),
    );
    await walkthroughRepository.deleteByClient(clientId);
  },

  async deleteByLocation(locationId: string) {
    const walkthroughs = await walkthroughRepository.listByLocation(locationId);
    await walkthroughAreaRepository.deleteByWalkthroughs(
      walkthroughs.map((walkthrough) => walkthrough.id),
    );
    await walkthroughRepository.deleteByLocation(locationId);
  },
};
