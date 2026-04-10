import "client-only";

import { clientRepository } from "@/lib/repositories/client-repository";
import { contactRepository } from "@/lib/repositories/contact-repository";
import type { Contact } from "@/lib/types/entities";
import { nowIso } from "@/lib/utils/dates";
import { createId } from "@/lib/utils/id";
import { auditLogService } from "@/lib/services/audit-log-service";

function matchesQuery(value: string, query: string) {
  return value.toLowerCase().includes(query.toLowerCase());
}

export const contactService = {
  async listContacts(search?: string) {
    const [contacts, clients] = await Promise.all([
      contactRepository.list(),
      clientRepository.list(),
    ]);

    const clientLookup = new Map(clients.map((client) => [client.id, client]));
    const items = contacts.map((contact) => ({
      ...contact,
      client: clientLookup.get(contact.clientId),
    }));

    if (!search?.trim()) {
      return items;
    }

    const query = search.trim().toLowerCase();

    return items.filter((contact) => {
      return [
        contact.name,
        contact.title,
        contact.phone,
        contact.email,
        contact.client?.companyName ?? "",
      ].some((field) => matchesQuery(field, query));
    });
  },

  async getContactById(id: string) {
    return contactRepository.findById(id);
  },

  async listContactsByClient(clientId: string) {
    return contactRepository.listByClient(clientId);
  },

  async createContact(input: {
    clientId: string;
    name: string;
    title: string;
    phone: string;
    email: string;
    isPrimary: boolean;
  }) {
    const client = await clientRepository.findById(input.clientId);

    if (!client) {
      throw new Error("Linked client not found.");
    }

    if (input.isPrimary) {
      await contactRepository.clearPrimaryForClient(input.clientId);
    }

    const timestamp = nowIso();
    const contact: Contact = {
      id: createId("contact"),
      clientId: input.clientId,
      name: input.name.trim(),
      title: input.title.trim(),
      phone: input.phone.trim(),
      email: input.email.trim(),
      isPrimary: input.isPrimary,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    await contactRepository.create(contact);
    await auditLogService.record({
      entityType: "contact",
      entityId: contact.id,
      action: "created",
      details: {
        clientId: input.clientId,
        summary: `Added contact ${contact.name} for ${client.companyName}`,
        companyName: client.companyName,
      },
    });

    return contact;
  },

  async updateContact(
    id: string,
    input: {
      clientId: string;
      name: string;
      title: string;
      phone: string;
      email: string;
      isPrimary: boolean;
    },
  ) {
    const [existing, client] = await Promise.all([
      contactRepository.findById(id),
      clientRepository.findById(input.clientId),
    ]);

    if (!existing || !client) {
      throw new Error("Contact or client not found.");
    }

    if (input.isPrimary) {
      await contactRepository.clearPrimaryForClient(input.clientId, id);
    }

    const updated: Contact = {
      ...existing,
      clientId: input.clientId,
      name: input.name.trim(),
      title: input.title.trim(),
      phone: input.phone.trim(),
      email: input.email.trim(),
      isPrimary: input.isPrimary,
      updatedAt: nowIso(),
    };

    await contactRepository.update(id, updated);
    await auditLogService.record({
      entityType: "contact",
      entityId: id,
      action: "updated",
      details: {
        clientId: input.clientId,
        summary: `Updated contact ${updated.name}`,
        companyName: client.companyName,
      },
    });

    return updated;
  },

  async deleteContact(id: string) {
    const existing = await contactRepository.findById(id);

    if (!existing) {
      return;
    }

    const client = await clientRepository.findById(existing.clientId);
    await contactRepository.delete(id);

    await auditLogService.record({
      entityType: "contact",
      entityId: id,
      action: "deleted",
      details: {
        clientId: existing.clientId,
        summary: `Deleted contact ${existing.name}`,
        companyName: client?.companyName,
      },
    });
  },
};
