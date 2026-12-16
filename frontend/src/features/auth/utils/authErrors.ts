import type { ApiError } from "../../../shared/utils/getErrorMessage";

/**
 * Backend error codes that belong to a specific auth form field. The backend
 * currently returns no `fieldErrors`, so this is the single place that maps
 * codes to fields. If the backend later adds `fieldErrors`, those win.
 */
export function authFieldErrors(error: ApiError): Record<string, string> {
  if (error.fieldErrors && Object.keys(error.fieldErrors).length > 0) {
    return error.fieldErrors;
  }

  switch (error.code) {
    case "EMAIL_TAKEN":
      return {
        email: "An account with this email already exists. Try logging in instead.",
      };
    case "EMAIL_NOT_FOUND":
      return {
        email: error.message || "This email is not registered.",
      };
    case "INVALID_OR_EXPIRED_CODE":
      return {
        code: "That code is incorrect or has expired. Request a new code and try again.",
      };
    case "TOO_MANY_ATTEMPTS":
      return {
        code: "Too many incorrect attempts. Request a new code to try again.",
      };
    default:
      return {};
  }
}
