import "client-only";

import { proposalRepository } from "@/lib/repositories/proposal-repository";
import { reminderRepository } from "@/lib/repositories/reminder-repository";
import { auditLogService } from "@/lib/services/audit-log-service";
import type { Reminder } from "@/lib/types/entities";
import { nowIso } from "@/lib/utils/dates";
import { createId } from "@/lib/utils/id";

export const reminderService = {
  async listReminders() {
    return reminderRepository.list();
  },

  async listByProposal(proposalId: string) {
    return reminderRepository.listByProposal(proposalId);
  },

  async createReminder(input: {
    proposalId: string;
    dueDate: string;
    note: string;
    completed?: boolean;
  }) {
    const proposal = await proposalRepository.findById(input.proposalId);

    if (!proposal) {
      throw new Error("Proposal not found.");
    }

    const timestamp = nowIso();
    const reminder: Reminder = {
      id: createId("reminder"),
      proposalId: input.proposalId,
      dueDate: input.dueDate,
      note: input.note.trim(),
      completed: input.completed ?? false,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    await reminderRepository.create(reminder);
    await auditLogService.record({
      entityType: "reminder",
      entityId: reminder.id,
      action: "created",
      details: {
        proposalId: proposal.id,
        proposalNumber: proposal.proposalNumber,
        reminderId: reminder.id,
        summary: `Created reminder for ${proposal.proposalNumber}`,
      },
    });

    return reminder;
  },

  async updateReminder(
    id: string,
    input: {
      dueDate: string;
      note: string;
      completed: boolean;
    },
  ) {
    const existing = await reminderRepository.findById(id);

    if (!existing) {
      throw new Error("Reminder not found.");
    }

    const proposal = await proposalRepository.findById(existing.proposalId);

    await reminderRepository.update(id, {
      dueDate: input.dueDate,
      note: input.note.trim(),
      completed: input.completed,
      updatedAt: nowIso(),
    });

    await auditLogService.record({
      entityType: "reminder",
      entityId: id,
      action: input.completed ? "completed" : "updated",
      details: {
        proposalId: existing.proposalId,
        proposalNumber: proposal?.proposalNumber,
        reminderId: id,
        summary: `${input.completed ? "Completed" : "Updated"} reminder for ${proposal?.proposalNumber ?? "proposal"}`,
      },
    });
  },

  async toggleCompleted(id: string, completed: boolean) {
    const existing = await reminderRepository.findById(id);

    if (!existing) {
      return;
    }

    await this.updateReminder(id, {
      dueDate: existing.dueDate,
      note: existing.note,
      completed,
    });
  },

  async deleteReminder(id: string) {
    const existing = await reminderRepository.findById(id);

    if (!existing) {
      return;
    }

    const proposal = await proposalRepository.findById(existing.proposalId);
    await reminderRepository.delete(id);
    await auditLogService.record({
      entityType: "reminder",
      entityId: id,
      action: "deleted",
      details: {
        proposalId: existing.proposalId,
        proposalNumber: proposal?.proposalNumber,
        reminderId: id,
        summary: `Deleted reminder for ${proposal?.proposalNumber ?? "proposal"}`,
      },
    });
  },
};
