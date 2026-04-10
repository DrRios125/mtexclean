import { NextResponse } from "next/server";

import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { hasSupabaseServiceRole, isSupabaseConfigured } from "@/lib/supabase/config";
import type { UserRole } from "@/lib/types/entities";
import { nowIso } from "@/lib/utils/dates";

function getDisplayName(user: {
  email?: string;
  user_metadata?: Record<string, unknown> | null;
}) {
  const candidate =
    typeof user.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name
      : typeof user.user_metadata?.name === "string"
        ? user.user_metadata.name
        : "";

  if (candidate.trim()) {
    return candidate.trim();
  }

  return user.email?.split("@")[0] ?? "M-Tex User";
}

export async function POST() {
  if (!isSupabaseConfigured() || !hasSupabaseServiceRole()) {
    return NextResponse.json(
      {
        error:
          "Supabase auth bootstrap is not configured. Add the publishable and service role environment variables first.",
      },
      { status: 503 },
    );
  }

  const supabase = await getSupabaseServerClient();

  if (!supabase) {
    return NextResponse.json({ error: "Supabase auth is not available." }, { status: 503 });
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ error: "Authentication is required." }, { status: 401 });
  }

  const admin = getSupabaseAdminClient();
  const timestamp = nowIso();

  const { data: existingProfile, error: existingProfileError } = await admin
    .from("user_profiles")
    .select("id, workspace_id, email, full_name, role, workspaces:workspace_id(id, name)")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (existingProfileError) {
    return NextResponse.json(
      { error: existingProfileError.message },
      { status: 500 },
    );
  }

  if (existingProfile) {
    return NextResponse.json({
      workspace: {
        id: existingProfile.workspace_id as string,
        name: ((existingProfile.workspaces as { name?: string } | null)?.name ??
          "M-Tex Workspace") as string,
      },
      profile: {
        id: existingProfile.id as string,
        email: (existingProfile.email as string) ?? user.email ?? "",
        fullName: (existingProfile.full_name as string) ?? getDisplayName(user),
        role: (existingProfile.role as UserRole) ?? "admin",
      },
    });
  }

  const workspaceName = `${getDisplayName(user)} Workspace`;
  const { data: workspace, error: workspaceError } = await admin
    .from("workspaces")
    .insert({
      name: workspaceName,
      owner_auth_user_id: user.id,
      created_at: timestamp,
      updated_at: timestamp,
    })
    .select("id, name")
    .single();

  if (workspaceError || !workspace) {
    return NextResponse.json(
      { error: workspaceError?.message ?? "Unable to create the workspace." },
      { status: 500 },
    );
  }

  const membershipResult = await admin.from("workspace_memberships").insert({
    workspace_id: workspace.id,
    auth_user_id: user.id,
    role: "admin",
    created_at: timestamp,
    updated_at: timestamp,
  });

  if (membershipResult.error) {
    return NextResponse.json(
      { error: membershipResult.error.message },
      { status: 500 },
    );
  }

  const { data: profile, error: profileError } = await admin
    .from("user_profiles")
    .insert({
      auth_user_id: user.id,
      workspace_id: workspace.id,
      email: user.email ?? "",
      full_name: getDisplayName(user),
      role: "admin",
      created_at: timestamp,
      updated_at: timestamp,
    })
    .select("id, email, full_name, role")
    .single();

  if (profileError || !profile) {
    return NextResponse.json(
      { error: profileError?.message ?? "Unable to create the user profile." },
      { status: 500 },
    );
  }

  return NextResponse.json({
    workspace: {
      id: workspace.id as string,
      name: workspace.name as string,
    },
    profile: {
      id: profile.id as string,
      email: (profile.email as string) ?? user.email ?? "",
      fullName: (profile.full_name as string) ?? getDisplayName(user),
      role: (profile.role as UserRole) ?? "admin",
    },
  });
}
