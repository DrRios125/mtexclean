import "client-only";

import { pricingTemplateRepository } from "@/lib/repositories/pricing-template-repository";
import { auditLogService } from "@/lib/services/audit-log-service";
import type {
  PricingTemplate,
  WalkthroughCondition,
  WalkthroughFrequency,
} from "@/lib/types/entities";
import { nowIso } from "@/lib/utils/dates";
import { createId } from "@/lib/utils/id";

function matchesQuery(value: string, query: string) {
  return value.toLowerCase().includes(query.toLowerCase());
}

export const pricingTemplateService = {
  async listTemplates(search?: string) {
    const templates = await pricingTemplateRepository.list();

    if (!search?.trim()) {
      return templates;
    }

    const query = search.trim().toLowerCase();

    return templates.filter((template) => {
      return [
        template.buildingType,
        template.serviceType,
        template.condition,
        template.frequency,
        template.notes,
      ].some((field) => matchesQuery(field, query));
    });
  },

  async getTemplateById(id: string) {
    return pricingTemplateRepository.findById(id);
  },

  async createTemplate(input: {
    buildingType: string;
    serviceType: string;
    condition: WalkthroughCondition | "";
    frequency: WalkthroughFrequency | "";
    squareFootageRangeMin: number | null;
    squareFootageRangeMax: number | null;
    estimatedHours: number | null;
    targetMargin: number | null;
    recommendedRangeMin: number | null;
    recommendedRangeMax: number | null;
    notes: string;
    active: boolean;
  }) {
    const timestamp = nowIso();
    const template: PricingTemplate = {
      id: createId("pricing-template"),
      buildingType: input.buildingType.trim(),
      serviceType: input.serviceType.trim(),
      condition: input.condition,
      frequency: input.frequency,
      squareFootageRangeMin: input.squareFootageRangeMin,
      squareFootageRangeMax: input.squareFootageRangeMax,
      estimatedHours: input.estimatedHours,
      targetMargin: input.targetMargin,
      recommendedRangeMin: input.recommendedRangeMin,
      recommendedRangeMax: input.recommendedRangeMax,
      notes: input.notes.trim(),
      active: input.active,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    await pricingTemplateRepository.create(template);
    await auditLogService.record({
      entityType: "pricingTemplate",
      entityId: template.id,
      action: "created",
      details: {
        summary: `Created pricing template for ${template.buildingType} / ${template.serviceType}`,
      },
    });

    return template;
  },

  async updateTemplate(
    id: string,
    input: {
      buildingType: string;
      serviceType: string;
      condition: WalkthroughCondition | "";
      frequency: WalkthroughFrequency | "";
      squareFootageRangeMin: number | null;
      squareFootageRangeMax: number | null;
      estimatedHours: number | null;
      targetMargin: number | null;
      recommendedRangeMin: number | null;
      recommendedRangeMax: number | null;
      notes: string;
      active: boolean;
    },
  ) {
    const existing = await pricingTemplateRepository.findById(id);

    if (!existing) {
      throw new Error("Pricing template not found.");
    }

    const updated: PricingTemplate = {
      ...existing,
      buildingType: input.buildingType.trim(),
      serviceType: input.serviceType.trim(),
      condition: input.condition,
      frequency: input.frequency,
      squareFootageRangeMin: input.squareFootageRangeMin,
      squareFootageRangeMax: input.squareFootageRangeMax,
      estimatedHours: input.estimatedHours,
      targetMargin: input.targetMargin,
      recommendedRangeMin: input.recommendedRangeMin,
      recommendedRangeMax: input.recommendedRangeMax,
      notes: input.notes.trim(),
      active: input.active,
      updatedAt: nowIso(),
    };

    await pricingTemplateRepository.update(id, updated);
    await auditLogService.record({
      entityType: "pricingTemplate",
      entityId: id,
      action: updated.active ? "updated" : "deactivated",
      details: {
        summary: `${updated.active ? "Updated" : "Deactivated"} pricing template for ${updated.buildingType} / ${updated.serviceType}`,
      },
    });

    return updated;
  },

  async setTemplateActive(id: string, active: boolean) {
    const existing = await pricingTemplateRepository.findById(id);

    if (!existing) {
      return;
    }

    await pricingTemplateRepository.update(id, {
      active,
      updatedAt: nowIso(),
    });
    await auditLogService.record({
      entityType: "pricingTemplate",
      entityId: id,
      action: active ? "updated" : "deactivated",
      details: {
        summary: `${active ? "Reactivated" : "Deactivated"} pricing template for ${existing.buildingType} / ${existing.serviceType}`,
      },
    });
  },
};
