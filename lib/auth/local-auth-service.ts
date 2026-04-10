import "client-only";

import { hashPassword, verifyPassword } from "@/lib/auth/password";
import {
  clearStoredSession,
  getStoredSession,
  storeSession,
} from "@/lib/auth/session-storage";
import { userRepository } from "@/lib/repositories/user-repository";
import { auditLogService } from "@/lib/services/audit-log-service";
import type { SessionUser, User } from "@/lib/types/entities";
import { nowIso } from "@/lib/utils/dates";
import { createId } from "@/lib/utils/id";

function toLocalSessionUser(user: User): SessionUser {
  return {
    id: user.id,
    authUserId: user.authUserId,
    profileId: user.id,
    workspaceId: user.workspaceId ?? "",
    email: user.email,
    name: user.name,
    role: user.role,
    authMode: "local-dev",
  };
}

export const localAuthService = {
  async hasUsers() {
    return (await userRepository.count()) > 0;
  },

  async restoreSession() {
    const session = getStoredSession();

    if (!session) {
      return null;
    }

    const user = await userRepository.findById(session.userId);

    if (!user) {
      clearStoredSession();
      return null;
    }

    return toLocalSessionUser(user);
  },

  async login(email: string, password: string) {
    const user = await userRepository.findByEmail(email.trim().toLowerCase());

    if (!user) {
      throw new Error("Email or password is incorrect.");
    }

    const isValid = await verifyPassword(password, user.passwordHash);

    if (!isValid) {
      throw new Error("Email or password is incorrect.");
    }

    const timestamp = nowIso();
    await userRepository.update(user.id, { lastLoginAt: timestamp, updatedAt: timestamp });
    storeSession({ userId: user.id, createdAt: timestamp, authMode: "local-dev" });
    await auditLogService.record({
      entityType: "auth",
      entityId: user.id,
      action: "sign-in",
      details: {
        summary: `Signed in locally as ${user.email}`,
      },
    });

    return toLocalSessionUser({ ...user, lastLoginAt: timestamp, updatedAt: timestamp });
  },

  async setupAdmin(input: { name: string; email: string; password: string }) {
    if (await this.hasUsers()) {
      throw new Error("A local admin is already configured on this device.");
    }

    const timestamp = nowIso();
    const normalizedEmail = input.email.trim().toLowerCase();
    const user: User = {
      id: createId("user"),
      email: normalizedEmail,
      passwordHash: await hashPassword(input.password),
      name: input.name.trim(),
      role: "admin",
      authUserId: "",
      workspaceId: "",
      isLocalOnly: true,
      lastLoginAt: timestamp,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    await userRepository.create(user);
    storeSession({ userId: user.id, createdAt: timestamp, authMode: "local-dev" });
    await auditLogService.record({
      entityType: "auth",
      entityId: user.id,
      action: "setup-local-admin",
      details: {
        summary: `Initialized local device access for ${user.email}`,
      },
    });

    return toLocalSessionUser(user);
  },

  async logout(userId?: string) {
    clearStoredSession();

    if (userId) {
      await auditLogService.record({
        entityType: "auth",
        entityId: userId,
        action: "sign-out",
        details: {
          summary: "Signed out of local device access",
        },
      });
    }
  },
};
