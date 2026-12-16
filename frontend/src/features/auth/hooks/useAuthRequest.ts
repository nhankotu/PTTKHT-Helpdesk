import { useEffect, useRef } from "react";
import { authApi } from "../api/auth.api";
import type { AuthResponse, UserProfile } from "../api/auth.api";
import { useAuth } from "./useAuth";

export class PortalAccessError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PortalAccessError";
  }
}

/** A response belongs to the form that submitted it, never a later page. */
export function useAuthRequest<T>(
  request: (values: T, signal?: AbortSignal) => Promise<AuthResponse>,
  validateProfile?: (profile: UserProfile) => string | null,
) {
  const { acceptSession } = useAuth();
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  return async (values: T) => {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    const response = await request(values, controller.signal);
    controller.signal.throwIfAborted();
    if (validateProfile) {
      if (!response.user) {
        throw new PortalAccessError("Không xác định được vai trò tài khoản.");
      }
      const rejection = validateProfile(response.user);
      if (rejection) {
        void authApi
          .logout(response.accessToken, response.refreshToken)
          .catch(() => undefined);
        throw new PortalAccessError(rejection);
      }
    }
    await acceptSession(response, controller.signal);
    return response.user;
  };
}
