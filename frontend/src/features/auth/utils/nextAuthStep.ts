import type { CurrentUser } from "../types/auth.types";

/**
 * Where a signed-in user has to go before they can use the app.
 * Returns null when all required steps are complete.
 *
 * Email not verified          -> verification screen
 * Moderator, pending          -> waiting for approval
 * Moderator, rejected         -> rejection screen
 * Student, no interests       -> interest picker
 * Organizer, no org profile   -> organization setup
 */
export function nextAuthStep(user: CurrentUser): string | null {
  if (!user.emailVerified) {
    return "/verify-email";
  }

  if (user.role === "moderator") {
    if (user.moderatorApprovalStatus === "pending") {
      return "/awaiting-approval";
    }

    if (user.moderatorApprovalStatus === "rejected") {
      return "/moderator-rejected";
    }
  }

  if (!user.onboardingComplete) {
    if (user.role === "student") {
      return "/onboarding/interests";
    }

    if (user.role === "organizer") {
      return "/onboarding/organization";
    }
  }

  return null;
}