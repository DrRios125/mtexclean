import "client-only";

import type { AppSession } from "@/lib/types/entities";

const SESSION_STORAGE_KEY = "mtex-field-proposal-session";

export function getStoredSession() {
  if (typeof window === "undefined") {
    return null;
  }

  const value = window.localStorage.getItem(SESSION_STORAGE_KEY);

  if (!value) {
    return null;
  }

  try {
    return JSON.parse(value) as AppSession;
  } catch {
    return null;
  }
}

export function storeSession(session: AppSession) {
  window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
}

export function clearStoredSession() {
  window.localStorage.removeItem(SESSION_STORAGE_KEY);
}
