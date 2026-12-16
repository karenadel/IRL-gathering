import { useNavigate } from "react-router-dom";

import { useAuth } from "../hooks/useAuth";
import { accountRestrictionInfo } from "../utils/accountRestriction";
import type { ApiError } from "../../../shared/utils/getErrorMessage";
import OnboardingLayout from "../../onboarding/components/OnboardingLayout";
import "../components/AuthForm.css";
import "../../onboarding/pages/OnboardingPages.css";

interface RestrictedAccountPageProps {
  /** The auth error that triggered the restriction, when one is available. */
  error?: ApiError | null;
}

/**
 * Full-screen notice for accounts that cannot use the app. Only codes the
 * backend actually returns are shown with specific copy; everything else falls
 * back to the generic message used before.
 */
function RestrictedAccountPage({ error }: RestrictedAccountPageProps) {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const restriction = accountRestrictionInfo(error);
  const title = restriction?.title ?? "Your account is restricted.";
  const intro =
    restriction?.intro ?? "You can't use IRL with this account right now.";
  const details = restriction?.details ?? [
    "If you believe this is a mistake, please contact the administration.",
  ];

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  return (
    <OnboardingLayout centered title={title} intro={intro}>
      <div className="await">
        <div className="await__badge" aria-hidden="true">
          <span className="await__badge-icon">!</span>
        </div>

        {details.map((line) => (
          <p key={line}>{line}</p>
        ))}

        <div className="onb-actions">
          <button
            type="button"
            className="form-secondary"
            onClick={handleLogout}
          >
            Log out
          </button>
        </div>
      </div>
    </OnboardingLayout>
  );
}

export default RestrictedAccountPage;
