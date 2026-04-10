import "client-only";

import { db } from "@/lib/db/dexie";
import type { StoredFileBlob } from "@/lib/types/entities";
import { sortByCreatedAtDesc } from "@/lib/utils/dates";

export interface StoredFileRepository {
  findById(id: string): Promise<StoredFileBlob | undefined>;
  listByProposalVersion(proposalVersionId: string): Promise<StoredFileBlob[]>;
  create(file: StoredFileBlob): Promise<void>;
  update(id: string, changes: Partial<StoredFileBlob>): Promise<void>;
  delete(id: string): Promise<void>;
  deleteByProposalVersion(proposalVersionId: string): Promise<void>;
  deleteByProposalVersions(proposalVersionIds: string[]): Promise<void>;
}

class DexieStoredFileRepository implements StoredFileRepository {
  async findById(id: string) {
    return db.storedFiles.get(id);
  }

  async listByProposalVersion(proposalVersionId: string) {
    return sortByCreatedAtDesc(
      await db.storedFiles
        .where("proposalVersionId")
        .equals(proposalVersionId)
        .toArray(),
    );
  }

  async create(file: StoredFileBlob) {
    await db.storedFiles.put(file);
  }

  async update(id: string, changes: Partial<StoredFileBlob>) {
    await db.storedFiles.update(id, changes);
  }

  async delete(id: string) {
    await db.storedFiles.delete(id);
  }

  async deleteByProposalVersion(proposalVersionId: string) {
    await db.storedFiles
      .where("proposalVersionId")
      .equals(proposalVersionId)
      .delete();
  }

  async deleteByProposalVersions(proposalVersionIds: string[]) {
    if (proposalVersionIds.length === 0) {
      return;
    }

    await db.storedFiles
      .where("proposalVersionId")
      .anyOf(proposalVersionIds)
      .delete();
  }
}

export const storedFileRepository: StoredFileRepository =
  new DexieStoredFileRepository();
