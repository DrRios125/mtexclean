import "client-only";

import { db } from "@/lib/db/dexie";
import type { Proposal } from "@/lib/types/entities";
import { sortByUpdatedAtDesc } from "@/lib/utils/dates";

export interface ProposalRepository {
  list(): Promise<Proposal[]>;
  listByClient(clientId: string): Promise<Proposal[]>;
  listByWalkthrough(walkthroughId: string): Promise<Proposal[]>;
  findById(id: string): Promise<Proposal | undefined>;
  create(proposal: Proposal): Promise<void>;
  update(id: string, changes: Partial<Proposal>): Promise<void>;
  deleteByClient(clientId: string): Promise<void>;
  deleteByLocation(locationId: string): Promise<void>;
}

class DexieProposalRepository implements ProposalRepository {
  async list() {
    return sortByUpdatedAtDesc(await db.proposals.toArray());
  }

  async listByClient(clientId: string) {
    return sortByUpdatedAtDesc(
      await db.proposals.where("clientId").equals(clientId).toArray(),
    );
  }

  async listByWalkthrough(walkthroughId: string) {
    return sortByUpdatedAtDesc(
      await db.proposals.where("walkthroughId").equals(walkthroughId).toArray(),
    );
  }

  async findById(id: string) {
    return db.proposals.get(id);
  }

  async create(proposal: Proposal) {
    await db.proposals.add(proposal);
  }

  async update(id: string, changes: Partial<Proposal>) {
    await db.proposals.update(id, changes);
  }

  async deleteByClient(clientId: string) {
    await db.proposals.where("clientId").equals(clientId).delete();
  }

  async deleteByLocation(locationId: string) {
    await db.proposals.where("locationId").equals(locationId).delete();
  }
}

export const proposalRepository: ProposalRepository = new DexieProposalRepository();
