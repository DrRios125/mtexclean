import "client-only";

import { db } from "@/lib/db/dexie";
import type { Walkthrough } from "@/lib/types/entities";
import { sortByUpdatedAtDesc } from "@/lib/utils/dates";

export interface WalkthroughRepository {
  list(): Promise<Walkthrough[]>;
  listByClient(clientId: string): Promise<Walkthrough[]>;
  listByLocation(locationId: string): Promise<Walkthrough[]>;
  findById(id: string): Promise<Walkthrough | undefined>;
  create(walkthrough: Walkthrough): Promise<void>;
  update(id: string, changes: Partial<Walkthrough>): Promise<void>;
  delete(id: string): Promise<void>;
  deleteByClient(clientId: string): Promise<void>;
  deleteByLocation(locationId: string): Promise<void>;
}

class DexieWalkthroughRepository implements WalkthroughRepository {
  async list() {
    return sortByUpdatedAtDesc(await db.walkthroughs.toArray());
  }

  async listByClient(clientId: string) {
    return sortByUpdatedAtDesc(
      await db.walkthroughs.where("clientId").equals(clientId).toArray(),
    );
  }

  async listByLocation(locationId: string) {
    return sortByUpdatedAtDesc(
      await db.walkthroughs.where("locationId").equals(locationId).toArray(),
    );
  }

  async findById(id: string) {
    return db.walkthroughs.get(id);
  }

  async create(walkthrough: Walkthrough) {
    await db.walkthroughs.add(walkthrough);
  }

  async update(id: string, changes: Partial<Walkthrough>) {
    await db.walkthroughs.update(id, changes);
  }

  async delete(id: string) {
    await db.walkthroughs.delete(id);
  }

  async deleteByClient(clientId: string) {
    await db.walkthroughs.where("clientId").equals(clientId).delete();
  }

  async deleteByLocation(locationId: string) {
    await db.walkthroughs.where("locationId").equals(locationId).delete();
  }
}

export const walkthroughRepository: WalkthroughRepository =
  new DexieWalkthroughRepository();
