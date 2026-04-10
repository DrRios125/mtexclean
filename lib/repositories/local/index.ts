import type { Table } from "dexie";

import { db } from "@/lib/db/dexie";
import type {
  AppSettings,
  Client,
  Contact,
  Proposal,
  ProposalDelivery,
  ProposalVersion,
  Reminder,
  Walkthrough,
  Location,
} from "@/lib/types/entities";
import { sortByUpdatedAtDesc } from "@/lib/utils/dates";

interface LocalEntityRepository<T extends { id: string; updatedAt: string }> {
  list(): Promise<T[]>;
  findById(id: string): Promise<T | undefined>;
  put(record: T): Promise<void>;
  update(id: string, changes: Partial<T>): Promise<void>;
  delete(id: string): Promise<void>;
}

function createLocalEntityRepository<T extends { id: string; updatedAt: string }>(
  table: Table<T, string, Partial<T>>,
): LocalEntityRepository<T> {
  return {
    async list() {
      return sortByUpdatedAtDesc(await table.toArray());
    },
    async findById(id) {
      return table.get(id);
    },
    async put(record) {
      await table.put(record);
    },
    async update(id, changes) {
      await table.update(id, changes as never);
    },
    async delete(id) {
      await table.delete(id);
    },
  };
}

export const localRepositories = {
  clients: createLocalEntityRepository<Client>(db.clients),
  contacts: createLocalEntityRepository<Contact>(db.contacts),
  locations: createLocalEntityRepository<Location>(db.locations),
  walkthroughs: createLocalEntityRepository<Walkthrough>(db.walkthroughs),
  proposals: createLocalEntityRepository<Proposal>(db.proposals),
  proposalVersions: createLocalEntityRepository<ProposalVersion>(db.proposalVersions),
  proposalDeliveries: createLocalEntityRepository<ProposalDelivery>(db.proposalDeliveries),
  reminders: createLocalEntityRepository<Reminder>(db.reminders),
  appSettings: createLocalEntityRepository<AppSettings>(db.appSettings),
};
