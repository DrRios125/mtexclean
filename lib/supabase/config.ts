import type { AuthMode } from "@/lib/types/entities";

export function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ??
    "";
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";

  return {
    url,
    publishableKey,
    serviceRoleKey,
  };
}

export function isSupabaseConfigured() {
  const { url, publishableKey } = getSupabaseConfig();
  return Boolean(url && publishableKey);
}

export function isLocalDevAuthForced() {
  return process.env.NEXT_PUBLIC_LOCAL_DEV_AUTH === "true";
}

export function getPreferredAuthMode(): AuthMode {
  if (isSupabaseConfigured() && !isLocalDevAuthForced()) {
    return "cloud";
  }

  return "local-dev";
}

export function hasSupabaseServiceRole() {
  return Boolean(getSupabaseConfig().serviceRoleKey);
}
