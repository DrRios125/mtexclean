import "client-only";

import { db } from "@/lib/db/dexie";
import type { OnboardingDetails } from "@/lib/types/entities";
import { sortByCreatedAtDesc } from "@/lib/utils/dates";

export interface OnboardingDetailsRepository {
  findById(id: string): Promise<OnboardingDetails | undefined>;
  listByProposal(proposalId: string): Promise<OnboardingDetails[]>;
  listByProposalVersion(proposalVersionId: string): Promise<OnboardingDetails[]>;
  create(detail: OnboardingDetails): Promise<void>;
  update(id: string, changes: Partial<OnboardingDetails>): Promise<void>;
  deleteByProposalVersion(proposalVersionId: string): Promise<void>;
  deleteByProposalVersions(proposalVersionIds: string[]): Promise<void>;
}

class DexieOnboardingDetailsRepository implements OnboardingDetailsRepository {
  async findById(id: string) {
    return db.onboardingDetails.get(id);
  }

  async listByProposal(proposalId: string) {
    return sortByCreatedAtDesc(
      await db.onboardingDetails.where("proposalId").equals(proposalId).toArray(),
    );
  }

  async listByProposalVersion(proposalVersionId: string) {
    return sortByCreatedAtDesc(
      await db.onboardingDetails
        .where("proposalVersionId")
        .equals(proposalVersionId)
        .toArray(),
    );
  }

  async create(detail: OnboardingDetails) {
    await db.onboardingDetails.put(detail);
  }

  async update(id: string, changes: Partial<OnboardingDetails>) {
    await db.onboardingDetails.update(id, changes);
  }

  async deleteByProposalVersion(proposalVersionId: string) {
    await db.onboardingDetails
      .where("proposalVersionId")
      .equals(proposalVersionId)
      .delete();
  }

  async deleteByProposalVersions(proposalVersionIds: string[]) {
    if (proposalVersionIds.length === 0) {
      return;
    }

    await db.onboardingDetails
      .where("proposalVersionId")
      .anyOf(proposalVersionIds)
      .delete();
  }
}

export const onboardingDetailsRepository: OnboardingDetailsRepository =
  new DexieOnboardingDetailsRepository();
