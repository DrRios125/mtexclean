import "client-only";

import { db } from "@/lib/db/dexie";
import type { TermsTemplate } from "@/lib/types/entities";
import { sortByUpdatedAtDesc } from "@/lib/utils/dates";

export interface TermsTemplateRepository {
  list(): Promise<TermsTemplate[]>;
  findById(id: string): Promise<TermsTemplate | undefined>;
  create(template: TermsTemplate): Promise<void>;
  update(id: string, changes: Partial<TermsTemplate>): Promise<void>;
}

class DexieTermsTemplateRepository implements TermsTemplateRepository {
  async list() {
    return sortByUpdatedAtDesc(await db.termsTemplates.toArray());
  }

  async findById(id: string) {
    return db.termsTemplates.get(id);
  }

  async create(template: TermsTemplate) {
    await db.termsTemplates.add(template);
  }

  async update(id: string, changes: Partial<TermsTemplate>) {
    await db.termsTemplates.update(id, changes);
  }
}

export const termsTemplateRepository: TermsTemplateRepository =
  new DexieTermsTemplateRepository();
