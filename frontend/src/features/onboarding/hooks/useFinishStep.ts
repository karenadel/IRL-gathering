import { useNavigate, useLocation } from "react-router-dom";
import { getCurrentUser } from "../../auth/api/auth.api";
import { useAuth } from "../../auth/hooks/useAuth";
import { getApiError } from "../../../shared/utils/getErrorMessage";

interface Destination {
  pathname?: string;
  search?: string;
  hash?: string;
}

interface RouterState {
  from?: Destination;
}

function getDestination(from?: Destination): string {
  const pathname = from?.pathname;

  if (!pathname || !pathname.startsWith("/") || pathname.startsWith("//")) {
    return "/";
  }

  return `${pathname}${from?.search ?? ""}${from?.hash ?? ""}`;
}

/**
 * Call after an onboarding request succeeds.
 * Re-reads the user so route guards can detect the completed step.
 */
export function useFinishStep() {
  const { applyUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  return async () => {
    try {
      const { user } = await getCurrentUser();
      applyUser(user);
    } catch (err) {
      // An expired session is handled centrally. Don't override its redirect.
      if (getApiError(err).code === "UNAUTHENTICATED") return;

      const state = location.state as RouterState | null;

      navigate(getDestination(state?.from), { replace: true });
    }
  };
}
