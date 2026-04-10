"use client";

import {
  createContext,
  startTransition,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import type { AuthRegistrationResult } from "@/lib/auth/authTypes";
import { ensureBaseSeedData } from "@/lib/db/seeds";
import { authService } from "@/lib/auth/authService";
import type { AuthMode, SessionUser } from "@/lib/types/entities";

interface AuthContextValue {
  mode: AuthMode;
  isReady: boolean;
  hasUsers: boolean;
  user: SessionUser | null;
  login: (email: string, password: string) => Promise<SessionUser>;
  register: (input: {
    name: string;
    email: string;
    password: string;
  }) => Promise<AuthRegistrationResult>;
  setupAdmin: (input: {
    name: string;
    email: string;
    password: string;
  }) => Promise<SessionUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<AuthMode>("local-dev");
  const [isReady, setIsReady] = useState(false);
  const [hasUsers, setHasUsers] = useState(false);
  const [user, setUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    let isMounted = true;
    let unsubscribe: () => void = () => {};

    void (async () => {
      await ensureBaseSeedData();
      const currentMode = authService.getMode();
      const [existingUsers, restoredUser] = await Promise.all([
        currentMode === "local-dev" ? authService.hasUsers() : Promise.resolve(true),
        authService.restoreSession(),
      ]);

      unsubscribe = authService.subscribe((nextUser) => {
        if (!isMounted) {
          return;
        }

        startTransition(() => {
          setUser(nextUser);
        });
      });

      if (!isMounted) {
        return;
      }

      startTransition(() => {
        setMode(currentMode);
        setHasUsers(existingUsers);
        setUser(restoredUser);
        setIsReady(true);
      });
    })();

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  const value: AuthContextValue = {
    mode,
    isReady,
    hasUsers,
    user,
    async login(email, password) {
      const sessionUser = await authService.login(email, password);

      startTransition(() => {
        setUser(sessionUser);
        setHasUsers(true);
      });

      return sessionUser;
    },
    async register(input) {
      const result = await authService.register(input);

      startTransition(() => {
        if (result.user) {
          setUser(result.user);
        }
        setHasUsers(true);
      });

      return result;
    },
    async setupAdmin(input) {
      const sessionUser = await authService.setupAdmin(input);

      startTransition(() => {
        setUser(sessionUser);
        setHasUsers(true);
      });

      return sessionUser;
    },
    async logout() {
      const currentUserId = user?.authUserId || user?.id;
      await authService.logout(currentUserId);

      startTransition(() => {
        setUser(null);
      });
    },
  };

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used within AuthProvider.");
  }

  return context;
}
