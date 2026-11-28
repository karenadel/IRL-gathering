
import axios from "axios";
import type { ApiErrorBody } from "../../api/api.types";

export interface ApiError {
  status?: number;
  code: string;
  message: string;
  fieldErrors?: Record<string, string>;
}

export const getApiError = (error: unknown): ApiError => {
  if (axios.isAxiosError<ApiErrorBody>(error)) {
    const responseError = error.response?.data?.error;

    return {
      status: error.response?.status,
      code: responseError?.code ?? "UNKNOWN_ERROR",
      message:
        responseError?.message ?? "Something went wrong.",
      fieldErrors: responseError?.fieldErrors,
    };
  }

  return {
    code: "UNKNOWN_ERROR",
    message:
      error instanceof Error
        ? error.message
        : "Something went wrong.",
  };
};
