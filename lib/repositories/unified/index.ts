import { cloudRepositories } from "@/lib/repositories/cloud";
import { localRepositories } from "@/lib/repositories/local";
import { syncQueueService } from "@/lib/sync/syncQueue";
import type {
  AppSettings,
  Client,
  Contact,
  Location,
  Proposal,
  ProposalDelivery,
  ProposalVersion,
  Reminder,
  Walkthrough,
} from "@/lib/types/entities";

interface UnifiedEntityRepository<T extends { id: string; updatedAt: string }> {
  listLocal(): Promise<T[]>;
  findLocalById(id: string): Promise<T | undefined>;
  saveLocal(record: T): Promise<void>;
  updateLocal(id: string, changes: Partial<T>): Promise<void>;
  deleteLocal(id: string): Promise<void>;
}

function createUnifiedEntityRepository<T extends { id: string; updatedAt: string }>(
  entityType: keyof typeof cloudRepositories,
  localRepository: {
    list(): Promise<T[]>;
    findById(id: string): Promise<T | undefined>;
    put(record: T): Promise<void>;
    update(id: string, changes: Partial<T>): Promise<void>;
    delete(id: string): Promise<void>;
  },
) {
  return {
    async listLocal() {
      return localRepository.list();
    },
    async findLocalById(id: string) {
      return localRepository.findById(id);
    },
    async saveLocal(record: T) {
      await localRepository.put(record);
      await syncQueueService.enqueueChange({
        entityType,
        entityId: record.id,
        operation: "upsert",
        payload: record as Record<string, unknown>,
      });
    },
    async updateLocal(id: string, changes: Partial<T>) {
      await localRepository.update(id, changes);
      const nextRecord = await localRepository.findById(id);

      if (nextRecord) {
        await syncQueueService.enqueueChange({
          entityType,
          entityId: id,
          operation: "upsert",
          payload: nextRecord as Record<string, unknown>,
        });
      }
    },
    async deleteLocal(id: string) {
      await localRepository.delete(id);
      await syncQueueService.enqueueChange({
        entityType,
        entityId: id,
        operation: "delete",
      });
    },
    cloud: cloudRepositories[entityType],
  } satisfies UnifiedEntityRepository<T> & {
    cloud: (typeof cloudRepositories)[typeof entityType];
  };
}

export const unifiedRepositories = {
  clients: createUnifiedEntityRepository<Client>("clients", localRepositories.clients),
  contacts: createUnifiedEntityRepository<Contact>("contacts", localRepositories.contacts),
  locations: createUnifiedEntityRepository<Location>("locations", localRepositories.locations),
  walkthroughs: createUnifiedEntityRepository<Walkthrough>(
    "walkthroughs",
    localRepositories.walkthroughs,
  ),
  proposals: createUnifiedEntityRepository<Proposal>("proposals", localRepositories.proposals),
  proposalVersions: createUnifiedEntityRepository<ProposalVersion>(
    "proposalVersions",
    localRepositories.proposalVersions,
  ),
  proposalDeliveries: createUnifiedEntityRepository<ProposalDelivery>(
    "proposalDeliveries",
    localRepositories.proposalDeliveries,
  ),
  reminders: createUnifiedEntityRepository<Reminder>("reminders", localRepositories.reminders),
  appSettings: createUnifiedEntityRepository<AppSettings>(
    "appSettings",
    localRepositories.appSettings,
  ),
};
