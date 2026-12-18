import axios from "axios";
import type { ApiErrorBody } from "./api.types";

const api = axios.create({
  baseURL: "/api",
  withCredentials: true,
  timeout: 20_000,
});

type SessionExpiredHandler = () => void;

let sessionExpiredHandler: SessionExpiredHandler | null = null;

/**
 * Register the app-level handler for an expired session. Only one handler is
 * needed, so a new registration replaces the previous one. Returns an
 * unsubscribe function.
 */
export const setSessionExpiredHandler = (
  handler: SessionExpiredHandler
): (() => void) => {
  sessionExpiredHandler = handler;

  return () => {
    if (sessionExpiredHandler === handler) sessionExpiredHandler = null;
  };
};

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError(error)) {
      const body = error.response?.data as Partial<ApiErrorBody> | undefined;
      const code = body?.error?.code;

      // A 401 with INVALID_CREDENTIALS is a normal login error, not an expired
      // session. Only UNAUTHENTICATED means the stored session is no longer
      // valid. A 403 (ACCOUNT_SUSPENDED) is a restricted account, not expiry.
      if (error.response?.status === 401 && code === "UNAUTHENTICATED") {
        sessionExpiredHandler?.();
      }
    }

    // Never retry: the caller still receives the original rejection.
    return Promise.reject(error);
  }
);

export default api;
