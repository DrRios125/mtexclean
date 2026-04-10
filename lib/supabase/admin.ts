import "server-only";

import { createClient } from "@supabase/supabase-js";

import {
  getSupabaseConfig,
  hasSupabaseServiceRole,
  isSupabaseConfigured,
} from "@/lib/supabase/config";

export function getSupabaseAdminClient() {
  if (!isSupabaseConfigured() || !hasSupabaseServiceRole()) {
    throw new Error(
      "Supabase service role credentials are missing. Set SUPABASE_SERVICE_ROLE_KEY to enable profile bootstrap.",
    );
  }

  const { url, serviceRoleKey } = getSupabaseConfig();

  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
