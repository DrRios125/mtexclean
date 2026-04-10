import "client-only";

import { db } from "@/lib/db/dexie";
import type { PricingTemplate } from "@/lib/types/entities";
import { sortByUpdatedAtDesc } from "@/lib/utils/dates";

export interface PricingTemplateRepository {
  list(): Promise<PricingTemplate[]>;
  findById(id: string): Promise<PricingTemplate | undefined>;
  create(item: PricingTemplate): Promise<void>;
  update(id: string, changes: Partial<PricingTemplate>): Promise<void>;
}

class DexiePricingTemplateRepository implements PricingTemplateRepository {
  async list() {
    return sortByUpdatedAtDesc(await db.pricingTemplates.toArray());
  }

  async findById(id: string) {
    return db.pricingTemplates.get(id);
  }

  async create(item: PricingTemplate) {
    await db.pricingTemplates.add(item);
  }

  async update(id: string, changes: Partial<PricingTemplate>) {
    await db.pricingTemplates.update(id, changes);
  }
}

export const pricingTemplateRepository: PricingTemplateRepository =
  new DexiePricingTemplateRepository();
