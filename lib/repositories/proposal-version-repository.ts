import "client-only";

import { db } from "@/lib/db/dexie";
import type { ProposalVersion } from "@/lib/types/entities";
import { sortByCreatedAtDesc, sortByUpdatedAtDesc } from "@/lib/utils/dates";

export interface ProposalVersionRepository {
  list(): Promise<ProposalVersion[]>;
  listByProposal(proposalId: string): Promise<ProposalVersion[]>;
  findById(id: string): Promise<ProposalVersion | undefined>;
  create(version: ProposalVersion): Promise<void>;
  update(id: string, changes: Partial<ProposalVersion>): Promise<void>;
  deleteByProposal(proposalId: string): Promise<void>;
}

class DexieProposalVersionRepository implements ProposalVersionRepository {
  async list() {
    return sortByUpdatedAtDesc(await db.proposalVersions.toArray());
  }

  async listByProposal(proposalId: string) {
    return sortByUpdatedAtDesc(
      await db.proposalVersions.where("proposalId").equals(proposalId).toArray(),
    );
  }

  async findById(id: string) {
    return db.proposalVersions.get(id);
  }

  async create(version: ProposalVersion) {
    await db.proposalVersions.add(version);
  }

  async update(id: string, changes: Partial<ProposalVersion>) {
    await db.proposalVersions.update(id, changes);
  }

  async deleteByProposal(proposalId: string) {
    const versions = sortByCreatedAtDesc(
      await db.proposalVersions.where("proposalId").equals(proposalId).toArray(),
    );

    await db.proposalVersions.bulkDelete(versions.map((version) => version.id));
  }
}

export const proposalVersionRepository: ProposalVersionRepository =
  new DexieProposalVersionRepository();
