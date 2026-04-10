import "server-only";

import { getSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { UserRole } from "@/lib/types/entities";

export interface AuthenticatedWorkspaceSession {
  authUserId: string;
  email: string;
  profileId: string;
  workspaceId: string;
  fullName: string;
  role: UserRole;
}

export async function getAuthenticatedWorkspaceSession() {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const supabase = await getSupabaseServerClient();

  if (!supabase) {
    return null;
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return null;
  }

  const { data: profile, error: profileError } = await supabase
    .from("user_profiles")
    .select("id, workspace_id, email, full_name, role")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (profileError || !profile) {
    return null;
  }

  return {
    authUserId: user.id,
    email: (profile.email as string) ?? user.email ?? "",
    profileId: profile.id as string,
    workspaceId: profile.workspace_id as string,
    fullName: (profile.full_name as string) ?? user.email ?? "M-Tex User",
    role: (profile.role as UserRole) ?? "admin",
  } satisfies AuthenticatedWorkspaceSession;
}

export async function requireAuthenticatedWorkspaceSession() {
  const session = await getAuthenticatedWorkspaceSession();

  if (!session) {
    throw new Error("Authentication is required.");
  }

  return session;
}
