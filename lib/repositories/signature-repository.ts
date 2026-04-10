import "client-only";

import { db } from "@/lib/db/dexie";
import type { Signature } from "@/lib/types/entities";
import { sortByCreatedAtDesc } from "@/lib/utils/dates";

export interface SignatureRepository {
  findById(id: string): Promise<Signature | undefined>;
  listByProposal(proposalId: string): Promise<Signature[]>;
  listByProposalVersion(proposalVersionId: string): Promise<Signature[]>;
  create(signature: Signature): Promise<void>;
  update(id: string, changes: Partial<Signature>): Promise<void>;
  delete(id: string): Promise<void>;
  deleteByProposalVersion(proposalVersionId: string): Promise<void>;
  deleteByProposalVersions(proposalVersionIds: string[]): Promise<void>;
}

class DexieSignatureRepository implements SignatureRepository {
  async findById(id: string) {
    return db.signatures.get(id);
  }

  async listByProposal(proposalId: string) {
    return sortByCreatedAtDesc(
      await db.signatures.where("proposalId").equals(proposalId).toArray(),
    );
  }

  async listByProposalVersion(proposalVersionId: string) {
    return sortByCreatedAtDesc(
      await db.signatures
        .where("proposalVersionId")
        .equals(proposalVersionId)
        .toArray(),
    );
  }

  async create(signature: Signature) {
    await db.signatures.put(signature);
  }

  async update(id: string, changes: Partial<Signature>) {
    await db.signatures.update(id, changes);
  }

  async delete(id: string) {
    await db.signatures.delete(id);
  }

  async deleteByProposalVersion(proposalVersionId: string) {
    await db.signatures.where("proposalVersionId").equals(proposalVersionId).delete();
  }

  async deleteByProposalVersions(proposalVersionIds: string[]) {
    if (proposalVersionIds.length === 0) {
      return;
    }

    await db.signatures.where("proposalVersionId").anyOf(proposalVersionIds).delete();
  }
}

export const signatureRepository: SignatureRepository =
  new DexieSignatureRepository();
