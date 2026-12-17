import { createContext } from "react";
import type { AuthResponse, UserProfile } from "../api/auth.api";

export type AuthContextValue = {
  user: UserProfile | null;
  restoring: boolean;
  restoreError: unknown;
  retryRestore: () => void;
  acceptSession: (
    response: AuthResponse,
    signal?: AbortSignal,
  ) => Promise<void>;
  setUserAvailability: (isAvailable: boolean) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<boolean>;
  logout: () => Promise<void>;
};

export const AuthContext = createContext<AuthContextValue | null>(null);
