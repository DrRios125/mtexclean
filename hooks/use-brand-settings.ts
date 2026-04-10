"use client";

import { useLiveQuery } from "dexie-react-hooks";

import { settingsService } from "@/lib/services/settings-service";

export function useBrandSettings() {
  return useLiveQuery(() => settingsService.getSettings(), []);
}
