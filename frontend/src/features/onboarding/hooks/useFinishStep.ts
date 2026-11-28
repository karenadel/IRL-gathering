import { useNavigate } from "react-router-dom";
import { getCurrentUser } from "../../auth/api/auth.api";
import { useAuth } from "../../auth/hooks/useAuth";
import { getApiError } from "../../../shared/utils/getErrorMessage";

/**
 * Call after an onboarding request succeeds. Re-reads the user so the route
 * guards see the finished step and move the person on. If the re-read fails
 * the step itself already worked, so just go home.
 */
export function useFinishStep() {
  const { applyUser } = useAuth();
  const navigate = useNavigate();

  return async () => {
    try {
      const { user } = await getCurrentUser();
      applyUser(user);
    } catch (err) {
      // An expired session is handled centrally (redirect + notice). Do not
      // override that redirect with a trip home.
      if (getApiError(err).code === "UNAUTHENTICATED") return;
      navigate("/", { replace: true });
    }
  };
}
