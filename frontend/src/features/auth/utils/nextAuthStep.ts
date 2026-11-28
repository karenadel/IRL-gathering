import type { CurrentUser } from "../types/auth.types";

/**
 * Where a signed-in user has to go before they can use the app.
 * Returns null when everything is done.
 *
 *   email not verified        -> code screen
 *   moderator, not approved   -> waiting screen
 *   student, no interests     -> interest picker
 *   organizer, no org profile -> organization setup
 */
export function nextAuthStep(user: CurrentUser): string | null {
  if (!user.emailVerified) return "/verify-email";

  if (user.role === "moderator" && user.accountState === "pending_approval") {
    return "/awaiting-approval";
  }

  // `=== false` on purpose: a missing field means "not tracked", not "not done".
  if (user.onboardingCompleted === false) {
    if (user.role === "student") return "/onboarding/interests";
    if (user.role === "organizer") return "/onboarding/organization";
  }

  return null;
}
