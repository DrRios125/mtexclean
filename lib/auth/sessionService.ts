"use client";

import type { Session } from "@supabase/supabase-js";

import type { AuthStateChangePayload } from "@/lib/auth/authTypes";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { getPreferredAuthMode } from "@/lib/supabase/config";

export const sessionService = {
  getMode() {
    return getPreferredAuthMode();
  },

  isCloudMode() {
    return getPreferredAuthMode() === "cloud";
  },

  async getCloudSession() {
    const supabase = getSupabaseBrowserClient();

    if (!supabase) {
      return null;
    }

    const {
      data: { session },
      error,
    } = await supabase.auth.getSession();

    if (error) {
      throw new Error(error.message);
    }

    return session;
  },

  subscribe(listener: (payload: AuthStateChangePayload) => void) {
    const supabase = getSupabaseBrowserClient();

    if (!supabase) {
      return () => undefined;
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      listener({ event, session: session as Session | null });
    });

    return () => {
      subscription.unsubscribe();
    };
  },
};
