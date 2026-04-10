import "client-only";

import { db } from "@/lib/db/dexie";
import type { Client } from "@/lib/types/entities";
import { sortByUpdatedAtDesc } from "@/lib/utils/dates";

export interface ClientRepository {
  list(): Promise<Client[]>;
  findById(id: string): Promise<Client | undefined>;
  create(client: Client): Promise<void>;
  update(id: string, changes: Partial<Client>): Promise<void>;
  delete(id: string): Promise<void>;
}

class DexieClientRepository implements ClientRepository {
  async list() {
    return sortByUpdatedAtDesc(await db.clients.toArray());
  }

  async findById(id: string) {
    return db.clients.get(id);
  }

  async create(client: Client) {
    await db.clients.add(client);
  }

  async update(id: string, changes: Partial<Client>) {
    await db.clients.update(id, changes);
  }

  async delete(id: string) {
    await db.clients.delete(id);
  }
}

export const clientRepository: ClientRepository = new DexieClientRepository();
