import "client-only";

import { db } from "@/lib/db/dexie";
import type { ProposalDelivery } from "@/lib/types/entities";
import { sortByCreatedAtDesc } from "@/lib/utils/dates";

export interface ProposalDeliveryRepository {
  findById(id: string): Promise<ProposalDelivery | undefined>;
  list(): Promise<ProposalDelivery[]>;
  listByProposal(proposalId: string): Promise<ProposalDelivery[]>;
  listByProposalVersion(proposalVersionId: string): Promise<ProposalDelivery[]>;
  create(delivery: ProposalDelivery): Promise<void>;
  update(id: string, changes: Partial<ProposalDelivery>): Promise<void>;
  delete(id: string): Promise<void>;
  deleteByProposalVersion(proposalVersionId: string): Promise<void>;
  deleteByProposalVersions(proposalVersionIds: string[]): Promise<void>;
}

class DexieProposalDeliveryRepository implements ProposalDeliveryRepository {
  async findById(id: string) {
    return db.proposalDeliveries.get(id);
  }

  async list() {
    return sortByCreatedAtDesc(await db.proposalDeliveries.toArray());
  }

  async listByProposal(proposalId: string) {
    return sortByCreatedAtDesc(
      await db.proposalDeliveries.where("proposalId").equals(proposalId).toArray(),
    );
  }

  async listByProposalVersion(proposalVersionId: string) {
    return sortByCreatedAtDesc(
      await db.proposalDeliveries
        .where("proposalVersionId")
        .equals(proposalVersionId)
        .toArray(),
    );
  }

  async create(delivery: ProposalDelivery) {
    await db.proposalDeliveries.put(delivery);
  }

  async update(id: string, changes: Partial<ProposalDelivery>) {
    await db.proposalDeliveries.update(id, changes);
  }

  async delete(id: string) {
    await db.proposalDeliveries.delete(id);
  }

  async deleteByProposalVersion(proposalVersionId: string) {
    await db.proposalDeliveries
      .where("proposalVersionId")
      .equals(proposalVersionId)
      .delete();
  }

  async deleteByProposalVersions(proposalVersionIds: string[]) {
    if (proposalVersionIds.length === 0) {
      return;
    }

    await db.proposalDeliveries
      .where("proposalVersionId")
      .anyOf(proposalVersionIds)
      .delete();
  }
}

export const proposalDeliveryRepository: ProposalDeliveryRepository =
  new DexieProposalDeliveryRepository();
