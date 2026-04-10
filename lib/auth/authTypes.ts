import type { AuthChangeEvent, Session } from "@supabase/supabase-js";

import type { SessionUser, UserRole } from "@/lib/types/entities";

export interface AuthStateChangePayload {
  event: AuthChangeEvent;
  session: Session | null;
}

export interface AuthRegistrationResult {
  user: SessionUser | null;
  requiresEmailConfirmation: boolean;
}

export interface BootstrapProfileResponse {
  workspace: {
    id: string;
    name: string;
  };
  profile: {
    id: string;
    email: string;
    fullName: string;
    role: UserRole;
  };
}
