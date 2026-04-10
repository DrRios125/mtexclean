import "client-only";

import { db } from "@/lib/db/dexie";
import type { ProposalAddOn } from "@/lib/types/entities";
import { sortByCreatedAtDesc } from "@/lib/utils/dates";

export interface ProposalAddOnRepository {
  listByProposalVersion(proposalVersionId: string): Promise<ProposalAddOn[]>;
  listByProposalVersions(proposalVersionIds: string[]): Promise<ProposalAddOn[]>;
  replaceForProposalVersion(
    proposalVersionId: string,
    addOns: ProposalAddOn[],
  ): Promise<void>;
  deleteByProposalVersion(proposalVersionId: string): Promise<void>;
  deleteByProposalVersions(proposalVersionIds: string[]): Promise<void>;
}

class DexieProposalAddOnRepository implements ProposalAddOnRepository {
  async listByProposalVersion(proposalVersionId: string) {
    return sortByCreatedAtDesc(
      await db.proposalAddOns
        .where("proposalVersionId")
        .equals(proposalVersionId)
        .toArray(),
    );
  }

  async listByProposalVersions(proposalVersionIds: string[]) {
    if (proposalVersionIds.length === 0) {
      return [];
    }

    return sortByCreatedAtDesc(
      await db.proposalAddOns
        .where("proposalVersionId")
        .anyOf(proposalVersionIds)
        .toArray(),
    );
  }

  async replaceForProposalVersion(proposalVersionId: string, addOns: ProposalAddOn[]) {
    await db.transaction("rw", [db.proposalAddOns], async () => {
      await db.proposalAddOns
        .where("proposalVersionId")
        .equals(proposalVersionId)
        .delete();

      if (addOns.length > 0) {
        await db.proposalAddOns.bulkAdd(addOns);
      }
    });
  }

  async deleteByProposalVersion(proposalVersionId: string) {
    await db.proposalAddOns
      .where("proposalVersionId")
      .equals(proposalVersionId)
      .delete();
  }

  async deleteByProposalVersions(proposalVersionIds: string[]) {
    if (proposalVersionIds.length === 0) {
      return;
    }

    await db.proposalAddOns
      .where("proposalVersionId")
      .anyOf(proposalVersionIds)
      .delete();
  }
}

export const proposalAddOnRepository: ProposalAddOnRepository =
  new DexieProposalAddOnRepository();
