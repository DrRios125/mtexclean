import "client-only";

import { serviceLibraryRepository } from "@/lib/repositories/service-library-repository";
import { auditLogService } from "@/lib/services/audit-log-service";
import type { PricingSuggestionType, ServiceLibraryItem } from "@/lib/types/entities";
import { nowIso } from "@/lib/utils/dates";
import { createId } from "@/lib/utils/id";

function matchesQuery(value: string, query: string) {
  return value.toLowerCase().includes(query.toLowerCase());
}

export const serviceLibraryService = {
  async listServices(search?: string) {
    const services = await serviceLibraryRepository.list();

    if (!search?.trim()) {
      return services;
    }

    const query = search.trim().toLowerCase();

    return services.filter((service) => {
      return [
        service.category,
        service.name,
        service.defaultDescription,
        service.defaultScopeBullet,
        service.pricingSuggestionType,
      ].some((field) => matchesQuery(field, query));
    });
  },

  async getServiceById(id: string) {
    return serviceLibraryRepository.findById(id);
  },

  async createService(input: {
    category: string;
    name: string;
    defaultDescription: string;
    defaultScopeBullet: string;
    pricingSuggestionType: PricingSuggestionType;
    defaultPricingHintsJson: string;
    active: boolean;
  }) {
    const timestamp = nowIso();
    const service: ServiceLibraryItem = {
      id: createId("service-library"),
      category: input.category.trim(),
      name: input.name.trim(),
      defaultDescription: input.defaultDescription.trim(),
      defaultScopeBullet: input.defaultScopeBullet.trim(),
      pricingSuggestionType: input.pricingSuggestionType,
      defaultPricingHintsJson: input.defaultPricingHintsJson.trim(),
      active: input.active,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    await serviceLibraryRepository.create(service);
    await auditLogService.record({
      entityType: "serviceLibrary",
      entityId: service.id,
      action: "created",
      details: {
        summary: `Created service library entry ${service.name}`,
      },
    });

    return service;
  },

  async updateService(
    id: string,
    input: {
      category: string;
      name: string;
      defaultDescription: string;
      defaultScopeBullet: string;
      pricingSuggestionType: PricingSuggestionType;
      defaultPricingHintsJson: string;
      active: boolean;
    },
  ) {
    const existing = await serviceLibraryRepository.findById(id);

    if (!existing) {
      throw new Error("Service library entry not found.");
    }

    const updated: ServiceLibraryItem = {
      ...existing,
      category: input.category.trim(),
      name: input.name.trim(),
      defaultDescription: input.defaultDescription.trim(),
      defaultScopeBullet: input.defaultScopeBullet.trim(),
      pricingSuggestionType: input.pricingSuggestionType,
      defaultPricingHintsJson: input.defaultPricingHintsJson.trim(),
      active: input.active,
      updatedAt: nowIso(),
    };

    await serviceLibraryRepository.update(id, updated);
    await auditLogService.record({
      entityType: "serviceLibrary",
      entityId: id,
      action: updated.active ? "updated" : "deactivated",
      details: {
        summary: `${updated.active ? "Updated" : "Deactivated"} service ${updated.name}`,
      },
    });

    return updated;
  },

  async setServiceActive(id: string, active: boolean) {
    const existing = await serviceLibraryRepository.findById(id);

    if (!existing) {
      return;
    }

    await serviceLibraryRepository.update(id, {
      active,
      updatedAt: nowIso(),
    });
    await auditLogService.record({
      entityType: "serviceLibrary",
      entityId: id,
      action: active ? "updated" : "deactivated",
      details: {
        summary: `${active ? "Reactivated" : "Deactivated"} service ${existing.name}`,
      },
    });
  },
};
