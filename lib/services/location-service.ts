import "client-only";

import { clientRepository } from "@/lib/repositories/client-repository";
import { locationRepository } from "@/lib/repositories/location-repository";
import type { Location } from "@/lib/types/entities";
import { nowIso } from "@/lib/utils/dates";
import { createId } from "@/lib/utils/id";
import { auditLogService } from "@/lib/services/audit-log-service";
import { proposalService } from "@/lib/services/proposal-service";
import { walkthroughService } from "@/lib/services/walkthrough-service";

function matchesQuery(value: string, query: string) {
  return value.toLowerCase().includes(query.toLowerCase());
}

export const locationService = {
  async listLocations(search?: string) {
    const [locations, clients] = await Promise.all([
      locationRepository.list(),
      clientRepository.list(),
    ]);

    const clientLookup = new Map(clients.map((client) => [client.id, client]));
    const items = locations.map((location) => ({
      ...location,
      client: clientLookup.get(location.clientId),
    }));

    if (!search?.trim()) {
      return items;
    }

    const query = search.trim().toLowerCase();

    return items.filter((location) => {
      return [
        location.serviceAddress,
        location.billingAddress,
        location.buildingType,
        location.notes,
        location.client?.companyName ?? "",
      ].some((field) => matchesQuery(field, query));
    });
  },

  async getLocationById(id: string) {
    return locationRepository.findById(id);
  },

  async listLocationsByClient(clientId: string) {
    return locationRepository.listByClient(clientId);
  },

  async createLocation(input: {
    clientId: string;
    serviceAddress: string;
    billingAddress: string;
    buildingType: string;
    squareFootage: number | null;
    notes: string;
  }) {
    const client = await clientRepository.findById(input.clientId);

    if (!client) {
      throw new Error("Linked client not found.");
    }

    const timestamp = nowIso();
    const location: Location = {
      id: createId("location"),
      clientId: input.clientId,
      serviceAddress: input.serviceAddress.trim(),
      billingAddress: input.billingAddress.trim(),
      buildingType: input.buildingType.trim(),
      squareFootage: input.squareFootage,
      notes: input.notes.trim(),
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    await locationRepository.create(location);
    await auditLogService.record({
      entityType: "location",
      entityId: location.id,
      action: "created",
      details: {
        clientId: input.clientId,
        summary: `Added location for ${client.companyName}`,
        companyName: client.companyName,
      },
    });

    return location;
  },

  async updateLocation(
    id: string,
    input: {
      clientId: string;
      serviceAddress: string;
      billingAddress: string;
      buildingType: string;
      squareFootage: number | null;
      notes: string;
    },
  ) {
    const [existing, client] = await Promise.all([
      locationRepository.findById(id),
      clientRepository.findById(input.clientId),
    ]);

    if (!existing || !client) {
      throw new Error("Location or client not found.");
    }

    const updated: Location = {
      ...existing,
      clientId: input.clientId,
      serviceAddress: input.serviceAddress.trim(),
      billingAddress: input.billingAddress.trim(),
      buildingType: input.buildingType.trim(),
      squareFootage: input.squareFootage,
      notes: input.notes.trim(),
      updatedAt: nowIso(),
    };

    await locationRepository.update(id, updated);
    await auditLogService.record({
      entityType: "location",
      entityId: id,
      action: "updated",
      details: {
        clientId: input.clientId,
        summary: `Updated location for ${client.companyName}`,
        companyName: client.companyName,
      },
    });

    return updated;
  },

  async deleteLocation(id: string) {
    const existing = await locationRepository.findById(id);

    if (!existing) {
      return;
    }

    const client = await clientRepository.findById(existing.clientId);
    await proposalService.deleteByLocation(id);
    await walkthroughService.deleteByLocation(id);
    await locationRepository.delete(id);

    await auditLogService.record({
      entityType: "location",
      entityId: id,
      action: "deleted",
      details: {
        clientId: existing.clientId,
        summary: `Deleted location for ${client?.companyName ?? "client"}`,
        companyName: client?.companyName,
      },
    });
  },
};
