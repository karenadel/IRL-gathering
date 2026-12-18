import axios from "axios";
import type { ApiErrorBody } from "./api.types";
import { createSharedReads } from "./shared-reads";

const api = axios.create({
  baseURL: "/api",
  withCredentials: true,
  timeout: 20_000,
});

const sharedReads = createSharedReads();
export const clearSharedReads = () => sharedReads.clear();
export const getSharedData = <T>(url: string, lifetime = 15_000): Promise<T> =>
  sharedReads.read(url, () => api.get<T>(url).then(response => response.data), lifetime);

// Invalidate before AND after writes: an older read finishing while a write is
// in progress must not populate the cache used by the next screen/notification.
const isWrite = (method?: string) => !["get", "head", "options"].includes((method ?? "get").toLowerCase());
api.interceptors.request.use(config => {
  if (isWrite(config.method)) clearSharedReads();
  return config;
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
  (response) => {
    if (isWrite(response.config.method) || response.config.url === "/auth/me") clearSharedReads();
    return response;
  },
  (error: unknown) => {
    if (axios.isAxiosError(error)) {
      if (isWrite(error.config?.method) || error.response?.status === 401 || error.response?.status === 403) clearSharedReads();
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
