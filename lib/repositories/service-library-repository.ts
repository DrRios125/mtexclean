import "client-only";

import { db } from "@/lib/db/dexie";
import type { ServiceLibraryItem } from "@/lib/types/entities";
import { sortByUpdatedAtDesc } from "@/lib/utils/dates";

export interface ServiceLibraryRepository {
  list(): Promise<ServiceLibraryItem[]>;
  findById(id: string): Promise<ServiceLibraryItem | undefined>;
  create(item: ServiceLibraryItem): Promise<void>;
  update(id: string, changes: Partial<ServiceLibraryItem>): Promise<void>;
}

class DexieServiceLibraryRepository implements ServiceLibraryRepository {
  async list() {
    return sortByUpdatedAtDesc(await db.serviceLibrary.toArray());
  }

  async findById(id: string) {
    return db.serviceLibrary.get(id);
  }

  async create(item: ServiceLibraryItem) {
    await db.serviceLibrary.add(item);
  }

  async update(id: string, changes: Partial<ServiceLibraryItem>) {
    await db.serviceLibrary.update(id, changes);
  }
}

export const serviceLibraryRepository: ServiceLibraryRepository =
  new DexieServiceLibraryRepository();
