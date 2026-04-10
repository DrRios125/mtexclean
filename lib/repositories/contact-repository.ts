import "client-only";

import { db } from "@/lib/db/dexie";
import type { Contact } from "@/lib/types/entities";
import { sortByUpdatedAtDesc } from "@/lib/utils/dates";

export interface ContactRepository {
  list(): Promise<Contact[]>;
  listByClient(clientId: string): Promise<Contact[]>;
  findById(id: string): Promise<Contact | undefined>;
  create(contact: Contact): Promise<void>;
  update(id: string, changes: Partial<Contact>): Promise<void>;
  clearPrimaryForClient(clientId: string, exceptId?: string): Promise<void>;
  delete(id: string): Promise<void>;
  deleteByClient(clientId: string): Promise<void>;
}

class DexieContactRepository implements ContactRepository {
  async list() {
    return sortByUpdatedAtDesc(await db.contacts.toArray());
  }

  async listByClient(clientId: string) {
    return sortByUpdatedAtDesc(
      await db.contacts.where("clientId").equals(clientId).toArray(),
    );
  }

  async findById(id: string) {
    return db.contacts.get(id);
  }

  async create(contact: Contact) {
    await db.contacts.add(contact);
  }

  async update(id: string, changes: Partial<Contact>) {
    await db.contacts.update(id, changes);
  }

  async clearPrimaryForClient(clientId: string, exceptId?: string) {
    const contacts = await db.contacts.where("clientId").equals(clientId).toArray();

    await Promise.all(
      contacts
        .filter((contact) => contact.id !== exceptId && contact.isPrimary)
        .map((contact) => db.contacts.update(contact.id, { isPrimary: false })),
    );
  }

  async delete(id: string) {
    await db.contacts.delete(id);
  }

  async deleteByClient(clientId: string) {
    await db.contacts.where("clientId").equals(clientId).delete();
  }
}

export const contactRepository: ContactRepository = new DexieContactRepository();
