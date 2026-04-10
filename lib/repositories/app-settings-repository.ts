import "client-only";

import { db } from "@/lib/db/dexie";
import type { AppSettings } from "@/lib/types/entities";

export interface AppSettingsRepository {
  get(): Promise<AppSettings | undefined>;
  save(settings: AppSettings): Promise<void>;
  update(id: string, changes: Partial<AppSettings>): Promise<void>;
}

class DexieAppSettingsRepository implements AppSettingsRepository {
  async get() {
    return db.appSettings.toCollection().first();
  }

  async save(settings: AppSettings) {
    await db.appSettings.put(settings);
  }

  async update(id: string, changes: Partial<AppSettings>) {
    await db.appSettings.update(id, changes);
  }
}

export const appSettingsRepository: AppSettingsRepository =
  new DexieAppSettingsRepository();
