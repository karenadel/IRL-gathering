import type { ApiError } from "../../../shared/utils/getErrorMessage";

export interface AccountRestrictionInfo {
  title: string;
  intro: string;
  details: string[];
}

/**
 * The backend returns a single code for every inactive account state:
 * `403 ACCOUNT_SUSPENDED` covers suspended, banned and deactivated accounts.
 * This helper recognises that code only. Any other error keeps the generic auth
 * error handling, so the UI never claims a state the API cannot report.
 */
const SUSPENDED: AccountRestrictionInfo = {
  title: "Your account is restricted.",
  intro: "You can't use IRL with this account right now.",
  details: [
    "The administration has paused access to this account.",
    "If you believe this is a mistake, please contact the administration.",
  ],
};

export function accountRestrictionInfo(
  error: ApiError | null | undefined
): AccountRestrictionInfo | null {
  return error?.code === "ACCOUNT_SUSPENDED" ? SUSPENDED : null;
}
