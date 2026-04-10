import "client-only";

import { termsTemplateRepository } from "@/lib/repositories/terms-template-repository";
import { auditLogService } from "@/lib/services/audit-log-service";
import type { TermsTemplate, TermsTemplateType } from "@/lib/types/entities";
import { nowIso } from "@/lib/utils/dates";
import { createId } from "@/lib/utils/id";

export const termsTemplateService = {
  async listTemplates() {
    return termsTemplateRepository.list();
  },

  async listActiveTemplates(type?: TermsTemplateType) {
    const templates = await termsTemplateRepository.list();

    return templates.filter((template) => {
      return template.active && (!type || template.type === type);
    });
  },

  async getTemplateById(id: string) {
    return termsTemplateRepository.findById(id);
  },

  async getDefaultTemplateByType(type: TermsTemplateType) {
    const templates = await this.listActiveTemplates(type);
    return templates[0] ?? null;
  },

  async createTemplate(input: {
    type: TermsTemplateType;
    title: string;
    body: string;
    active: boolean;
  }) {
    const timestamp = nowIso();
    const template: TermsTemplate = {
      id: createId("terms-template"),
      type: input.type,
      title: input.title.trim(),
      body: input.body.trim(),
      active: input.active,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    await termsTemplateRepository.create(template);
    await auditLogService.record({
      entityType: "termsTemplate",
      entityId: template.id,
      action: "created",
      details: {
        summary: `Created ${template.type} terms template ${template.title}`,
      },
    });

    return template;
  },

  async updateTemplate(
    id: string,
    input: {
      type: TermsTemplateType;
      title: string;
      body: string;
      active: boolean;
    },
  ) {
    const existing = await termsTemplateRepository.findById(id);

    if (!existing) {
      throw new Error("Terms template not found.");
    }

    const updated: TermsTemplate = {
      ...existing,
      type: input.type,
      title: input.title.trim(),
      body: input.body.trim(),
      active: input.active,
      updatedAt: nowIso(),
    };

    await termsTemplateRepository.update(id, updated);
    await auditLogService.record({
      entityType: "termsTemplate",
      entityId: id,
      action: updated.active ? "updated" : "deactivated",
      details: {
        summary: `${updated.active ? "Updated" : "Deactivated"} terms template ${updated.title}`,
      },
    });

    return updated;
  },

  async setTemplateActive(id: string, active: boolean) {
    const existing = await termsTemplateRepository.findById(id);

    if (!existing) {
      return;
    }

    await termsTemplateRepository.update(id, {
      active,
      updatedAt: nowIso(),
    });
    await auditLogService.record({
      entityType: "termsTemplate",
      entityId: id,
      action: active ? "updated" : "deactivated",
      details: {
        summary: `${active ? "Reactivated" : "Deactivated"} terms template ${existing.title}`,
      },
    });
  },
};
