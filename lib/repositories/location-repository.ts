import "client-only";

import { db } from "@/lib/db/dexie";
import type { Location } from "@/lib/types/entities";
import { sortByUpdatedAtDesc } from "@/lib/utils/dates";

export interface LocationRepository {
  list(): Promise<Location[]>;
  listByClient(clientId: string): Promise<Location[]>;
  findById(id: string): Promise<Location | undefined>;
  create(location: Location): Promise<void>;
  update(id: string, changes: Partial<Location>): Promise<void>;
  delete(id: string): Promise<void>;
  deleteByClient(clientId: string): Promise<void>;
}

class DexieLocationRepository implements LocationRepository {
  async list() {
    return sortByUpdatedAtDesc(await db.locations.toArray());
  }

  async listByClient(clientId: string) {
    return sortByUpdatedAtDesc(
      await db.locations.where("clientId").equals(clientId).toArray(),
    );
  }

  async findById(id: string) {
    return db.locations.get(id);
  }

  async create(location: Location) {
    await db.locations.add(location);
  }

  async update(id: string, changes: Partial<Location>) {
    await db.locations.update(id, changes);
  }

  async delete(id: string) {
    await db.locations.delete(id);
  }

  async deleteByClient(clientId: string) {
    await db.locations.where("clientId").equals(clientId).delete();
  }
}

export const locationRepository: LocationRepository =
  new DexieLocationRepository();
