import axios from "axios";
import type { ApiErrorBody } from "../../api/api.types";

export type ApiErrorKind =
  | "validation"
  | "authentication"
  | "otp"
  | "rate-limit"
  | "network"
  | "server"
  | "unexpected";

export interface ApiError {
  status?: number;
  code: string;
  message: string;
  fieldErrors?: Record<string, string>;
  kind: ApiErrorKind;
  /** Seconds the user should wait before retrying, when the backend reports it. */
  retryAfterSeconds?: number;
}

const OTP_CODES = new Set([
  "INVALID_OR_EXPIRED_CODE",
  "INVALID_OR_EXPIRED_RESET",
  "TOO_MANY_ATTEMPTS",
]);

function readHeader(headers: unknown, name: string): string | undefined {
  if (!headers || typeof headers !== "object") return undefined;

  const getter = (headers as { get?: unknown }).get;
  if (typeof getter === "function") {
    const value = (headers as { get: (headerName: string) => unknown }).get(name);
    if (typeof value === "string") return value;
  }

  const record = headers as Record<string, unknown>;
  const key = Object.keys(record).find(
    (headerName) => headerName.toLowerCase() === name.toLowerCase()
  );
  const value = key ? record[key] : undefined;

  if (typeof value === "string") return value;
  if (Array.isArray(value) && typeof value[0] === "string") return value[0];
  return undefined;
}

function secondsFrom(value: string | undefined): number | undefined {
  if (!value) return undefined;

  const text = value.trim();
  if (/^[0-9]+$/.test(text)) return Number(text);

  const date = Date.parse(text);
  if (Number.isNaN(date)) return undefined;

  return Math.max(0, Math.ceil((date - Date.now()) / 1000));
}

function retryAfterFromHeaders(headers: unknown): number | undefined {
  const retryAfter = secondsFrom(readHeader(headers, "retry-after"));
  if (retryAfter !== undefined) return retryAfter;

  const rateLimitReset = secondsFrom(readHeader(headers, "ratelimit-reset"));
  if (rateLimitReset !== undefined) return rateLimitReset;

  // Draft-7/8 combined header: "limit=30, remaining=0, reset=900".
  const combined = readHeader(headers, "ratelimit");
  const reset = combined?.match(/(?:^|,)\s*reset=([0-9]+)/i);
  return reset ? Number(reset[1]) : undefined;
}

function retryAfterFromMessage(message: string | undefined): number | undefined {
  if (!message) return undefined;

  // The OTP resend cooldown is the one backend 429 that carries its timing in
  // the message instead of a header.
  const match = message.match(/wait\s+([0-9]+)\s+seconds?/i);
  return match ? Number(match[1]) : undefined;
}

function classify(status: number | undefined, code: string): ApiErrorKind {
  if (OTP_CODES.has(code)) return "otp";
  if (code === "TOO_MANY_REQUESTS" || status === 429) return "rate-limit";
  if (status === 401 || status === 403) return "authentication";
  if (status === 400 || status === 409 || status === 422) return "validation";
  if (status !== undefined && status >= 500) return "server";
  return "unexpected";
}

function friendlyMessage(
  status: number | undefined,
  code: string,
  backendMessage: string | undefined
): string {
  if (code === "EMAIL_TAKEN") {
    return "An account with this email already exists.";
  }

  if (code === "MAIL_UNAVAILABLE") {
    return "We couldn't send the email right now. Please try again in a moment.";
  }

  if (code === "ROLE_HISTORY_CONFLICT") {
    return "This account has activity tied to its current role, so the switch was refused. The account and invitation are unchanged.";
  }

  if (status === 401) {
    if (code === "INVALID_CREDENTIALS") {
      return backendMessage ?? "Email or password is incorrect.";
    }
    return "Your session has expired. Please log in again.";
  }

  if (status === 403) {
    if (code === "ACCOUNT_SUSPENDED") {
      return "This account is not active.";
    }
    return backendMessage ?? "You don't have permission to do that.";
  }

  if (status === 429) {
    return backendMessage ?? "Too many requests. Please wait a moment and try again.";
  }

  if (status !== undefined && status >= 500) {
    return "Something went wrong on our side. Please try again.";
  }

  if (backendMessage) return backendMessage;
  return "Something went wrong. Please try again.";
}

export const getApiError = (error: unknown): ApiError => {
  if (!axios.isAxiosError<ApiErrorBody>(error)) {
    return {
      code: "UNKNOWN_ERROR",
      message: "Something went wrong. Please try again.",
      kind: "unexpected",
    };
  }

  if (!error.response) {
    const timedOut =
      error.code === "ECONNABORTED" || error.code === "ETIMEDOUT";

    return {
      code: timedOut ? "REQUEST_TIMEOUT" : "NETWORK_ERROR",
      message: timedOut
        ? "The request took too long. Please try again."
        : "We couldn't reach the server. Check your connection and try again.",
      kind: "network",
    };
  }

  const status = error.response.status;
  const responseError = error.response.data?.error;
  const code = responseError?.code ?? "UNKNOWN_ERROR";
  const retryAfterSeconds =
    retryAfterFromHeaders(error.response.headers) ??
    retryAfterFromMessage(responseError?.message);

  return {
    status,
    code,
    message: friendlyMessage(status, code, responseError?.message),
    fieldErrors: responseError?.fieldErrors,
    kind: classify(status, code),
    ...(retryAfterSeconds !== undefined ? { retryAfterSeconds } : {}),
  };
};
