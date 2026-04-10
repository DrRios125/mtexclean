import "client-only";

import { db } from "@/lib/db/dexie";
import type { Reminder } from "@/lib/types/entities";

export interface ReminderRepository {
  list(): Promise<Reminder[]>;
  listByProposal(proposalId: string): Promise<Reminder[]>;
  findById(id: string): Promise<Reminder | undefined>;
  create(reminder: Reminder): Promise<void>;
  update(id: string, changes: Partial<Reminder>): Promise<void>;
  delete(id: string): Promise<void>;
  deleteByProposal(proposalId: string): Promise<void>;
}

function sortByDueDate(items: Reminder[]) {
  return [...items].sort((left, right) => {
    if (left.completed !== right.completed) {
      return Number(left.completed) - Number(right.completed);
    }

    return left.dueDate.localeCompare(right.dueDate);
  });
}

class DexieReminderRepository implements ReminderRepository {
  async list() {
    return sortByDueDate(await db.reminders.toArray());
  }

  async listByProposal(proposalId: string) {
    return sortByDueDate(
      await db.reminders.where("proposalId").equals(proposalId).toArray(),
    );
  }

  async findById(id: string) {
    return db.reminders.get(id);
  }

  async create(reminder: Reminder) {
    await db.reminders.add(reminder);
  }

  async update(id: string, changes: Partial<Reminder>) {
    await db.reminders.update(id, changes);
  }

  async delete(id: string) {
    await db.reminders.delete(id);
  }

  async deleteByProposal(proposalId: string) {
    await db.reminders.where("proposalId").equals(proposalId).delete();
  }
}

export const reminderRepository: ReminderRepository = new DexieReminderRepository();
