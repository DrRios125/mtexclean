import "client-only";

import { clientRepository } from "@/lib/repositories/client-repository";
import { contactRepository } from "@/lib/repositories/contact-repository";
import { locationRepository } from "@/lib/repositories/location-repository";
import { proposalRepository } from "@/lib/repositories/proposal-repository";
import { walkthroughRepository } from "@/lib/repositories/walkthrough-repository";
import { auditLogService } from "@/lib/services/audit-log-service";
import { proposalService } from "@/lib/services/proposal-service";
import { walkthroughService } from "@/lib/services/walkthrough-service";
import type { Client, ClientDetailData } from "@/lib/types/entities";
import { nowIso } from "@/lib/utils/dates";
import { createId } from "@/lib/utils/id";

function matchesQuery(value: string, query: string) {
  return value.toLowerCase().includes(query.toLowerCase());
}

export const clientService = {
  async listClients(search?: string) {
    const clients = await clientRepository.list();

    if (!search?.trim()) {
      return clients;
    }

    const query = search.trim().toLowerCase();

    return clients.filter((client) => {
      return [
        client.companyName,
        client.currentCleaningProvider,
        client.referredBy,
        client.notes,
      ].some((field) => matchesQuery(field, query));
    });
  },

  async getClientById(id: string) {
    return clientRepository.findById(id);
  },

  async getClientDetail(id: string): Promise<ClientDetailData | null> {
    const client = await clientRepository.findById(id);

    if (!client) {
      return null;
    }

    const [contacts, locations, walkthroughs, proposals, recentActivity] = await Promise.all([
      contactRepository.listByClient(id),
      locationRepository.listByClient(id),
      walkthroughRepository.listByClient(id),
      proposalRepository.listByClient(id),
      auditLogService.listForClient(id),
    ]);

    return { client, contacts, locations, walkthroughs, proposals, recentActivity };
  },

  async createClient(input: {
    companyName: string;
    currentCleaningProvider: string;
    referredBy: string;
    notes: string;
  }) {
    const timestamp = nowIso();
    const client: Client = {
      id: createId("client"),
      companyName: input.companyName.trim(),
      currentCleaningProvider: input.currentCleaningProvider.trim(),
      referredBy: input.referredBy.trim(),
      notes: input.notes.trim(),
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    await clientRepository.create(client);
    await auditLogService.record({
      entityType: "client",
      entityId: client.id,
      action: "created",
      details: {
        clientId: client.id,
        summary: `Created client ${client.companyName}`,
        companyName: client.companyName,
      },
    });

    return client;
  },

  async updateClient(
    id: string,
    input: {
      companyName: string;
      currentCleaningProvider: string;
      referredBy: string;
      notes: string;
    },
  ) {
    const existing = await clientRepository.findById(id);

    if (!existing) {
      throw new Error("Client not found.");
    }

    const updated: Client = {
      ...existing,
      companyName: input.companyName.trim(),
      currentCleaningProvider: input.currentCleaningProvider.trim(),
      referredBy: input.referredBy.trim(),
      notes: input.notes.trim(),
      updatedAt: nowIso(),
    };

    await clientRepository.update(id, updated);
    await auditLogService.record({
      entityType: "client",
      entityId: id,
      action: "updated",
      details: {
        clientId: id,
        summary: `Updated client ${updated.companyName}`,
        companyName: updated.companyName,
      },
    });

    return updated;
  },

  async deleteClient(id: string) {
    const existing = await clientRepository.findById(id);

    if (!existing) {
      return;
    }

    const [contacts, locations, walkthroughs, proposals] = await Promise.all([
      contactRepository.listByClient(id),
      locationRepository.listByClient(id),
      walkthroughRepository.listByClient(id),
      proposalRepository.listByClient(id),
    ]);

    await Promise.all([
      proposalService.deleteByClient(id),
      walkthroughService.deleteByClient(id),
      contactRepository.deleteByClient(id),
      locationRepository.deleteByClient(id),
      clientRepository.delete(id),
    ]);

    await auditLogService.record({
      entityType: "client",
      entityId: id,
      action: "deleted",
      details: {
        clientId: id,
        summary: `Deleted client ${existing.companyName}`,
        companyName: existing.companyName,
        relatedCount:
          contacts.length + locations.length + walkthroughs.length + proposals.length,
      },
    });
  },
};
