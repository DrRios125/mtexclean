"use client";

import type { Session } from "@supabase/supabase-js";

import type {
  AuthRegistrationResult,
  BootstrapProfileResponse,
} from "@/lib/auth/authTypes";
import { localAuthService } from "@/lib/auth/local-auth-service";
import { sessionService } from "@/lib/auth/sessionService";
import { userRepository } from "@/lib/repositories/user-repository";
import { auditLogService } from "@/lib/services/audit-log-service";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { SessionUser, User } from "@/lib/types/entities";
import { nowIso } from "@/lib/utils/dates";
import { createId } from "@/lib/utils/id";

async function bootstrapCloudProfile(session: Session): Promise<SessionUser> {
  const response = await fetch("/api/auth/bootstrap-profile", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    cache: "no-store",
  });

  if (!response.ok) {
    const message =
      (await response.json().catch(() => null))?.error ??
      "Unable to prepare the authenticated workspace.";
    throw new Error(message);
  }

  const payload = (await response.json()) as BootstrapProfileResponse;
  const timestamp = nowIso();
  const email = session.user.email?.trim().toLowerCase() || payload.profile.email;
  const existing = await userRepository.findByAuthUserId(session.user.id);

  const cachedUser: User = {
    id: existing?.id ?? createId("user"),
    email,
    passwordHash: existing?.passwordHash ?? "",
    name: payload.profile.fullName,
    role: payload.profile.role,
    authUserId: session.user.id,
    workspaceId: payload.workspace.id,
    isLocalOnly: false,
    lastLoginAt: timestamp,
    createdAt: existing?.createdAt ?? timestamp,
    updatedAt: timestamp,
    deletedAt: existing?.deletedAt,
    lastSyncedAt: existing?.lastSyncedAt,
    ownerUserId: existing?.ownerUserId,
    lastModifiedBy: existing?.lastModifiedBy,
  };

  if (existing) {
    await userRepository.update(existing.id, cachedUser);
  } else {
    await userRepository.create(cachedUser);
  }

  return {
    id: cachedUser.id,
    authUserId: session.user.id,
    profileId: payload.profile.id,
    workspaceId: payload.workspace.id,
    email,
    name: payload.profile.fullName,
    role: payload.profile.role,
    authMode: "cloud",
  };
}

export const authService = {
  getMode() {
    return sessionService.getMode();
  },

  isCloudMode() {
    return sessionService.isCloudMode();
  },

  subscribe(listener: (user: SessionUser | null) => void) {
    if (!this.isCloudMode()) {
      return () => undefined;
    }

    return sessionService.subscribe(async ({ event, session }) => {
      if (event === "SIGNED_OUT" || !session?.user) {
        listener(null);
        return;
      }

      try {
        listener(await bootstrapCloudProfile(session));
      } catch {
        listener(null);
      }
    });
  },

  async hasUsers() {
    if (this.isCloudMode()) {
      return true;
    }

    return localAuthService.hasUsers();
  },

  async restoreSession() {
    if (!this.isCloudMode()) {
      return localAuthService.restoreSession();
    }

    const session = await sessionService.getCloudSession();

    if (!session?.user) {
      return null;
    }

    return bootstrapCloudProfile(session);
  },

  async login(email: string, password: string) {
    if (!this.isCloudMode()) {
      return localAuthService.login(email, password);
    }

    const supabase = getSupabaseBrowserClient();

    if (!supabase) {
      throw new Error("Supabase is not configured.");
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      throw new Error(error.message);
    }

    if (!data.session) {
      throw new Error("The account signed in but no active session was returned.");
    }

    const sessionUser = await bootstrapCloudProfile(data.session);
    await auditLogService.record({
      entityType: "auth",
      entityId: sessionUser.authUserId,
      action: "sign-in",
      details: {
        summary: `Signed in as ${sessionUser.email}`,
      },
    });

    return sessionUser;
  },

  async register(input: { name: string; email: string; password: string }) {
    if (!this.isCloudMode()) {
      return {
        user: await localAuthService.setupAdmin(input),
        requiresEmailConfirmation: false,
      } satisfies AuthRegistrationResult;
    }

    const supabase = getSupabaseBrowserClient();

    if (!supabase) {
      throw new Error("Supabase is not configured.");
    }

    const { data, error } = await supabase.auth.signUp({
      email: input.email.trim(),
      password: input.password,
      options: {
        data: {
          full_name: input.name.trim(),
        },
      },
    });

    if (error) {
      throw new Error(error.message);
    }

    if (!data.session) {
      return {
        user: null,
        requiresEmailConfirmation: true,
      } satisfies AuthRegistrationResult;
    }

    const sessionUser = await bootstrapCloudProfile(data.session);
    await auditLogService.record({
      entityType: "auth",
      entityId: sessionUser.authUserId,
      action: "sign-up",
      details: {
        summary: `Created account ${sessionUser.email}`,
      },
    });

    return {
      user: sessionUser,
      requiresEmailConfirmation: false,
    } satisfies AuthRegistrationResult;
  },

  async setupAdmin(input: { name: string; email: string; password: string }) {
    return localAuthService.setupAdmin(input);
  },

  async logout(userId?: string) {
    if (!this.isCloudMode()) {
      await localAuthService.logout(userId);
      return;
    }

    const supabase = getSupabaseBrowserClient();

    if (!supabase) {
      throw new Error("Supabase is not configured.");
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { error } = await supabase.auth.signOut();

    if (error) {
      throw new Error(error.message);
    }

    if (user?.id || userId) {
      await auditLogService.record({
        entityType: "auth",
        entityId: user?.id ?? userId ?? "",
        action: "sign-out",
        details: {
          summary: "Signed out of the authenticated workspace",
        },
      });
    }
  },
};
