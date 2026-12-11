import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import OnboardingLayout from "../../onboarding/components/OnboardingLayout";
import "../components/AuthForm.css";
import "../../onboarding/pages/OnboardingPages.css";

// The backend uses ACCOUNT_SUSPENDED for suspended, banned and deactivated
// accounts, so the message stays generic.
function RestrictedAccountPage() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  return (
    <OnboardingLayout
      centered
      title="Your account is restricted."
      intro="You can't use IRL with this account right now."
    >
      <div className="await">
        <div className="await__badge" aria-hidden="true">
          <span className="await__badge-icon">!</span>
        </div>

        <p>
          If you believe this is a mistake, please contact the administration.
        </p>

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