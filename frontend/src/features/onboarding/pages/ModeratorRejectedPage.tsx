import { useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/hooks/useAuth";
import OnboardingLayout from "../components/OnboardingLayout";
import "../../auth/components/AuthForm.css";
import "./OnboardingPages.css";

function ModeratorRejectedPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  return (
    <OnboardingLayout
      centered
      title="Moderator application not approved."
      intro="Unfortunately, your request for moderator access was not approved."
    >
      <div className="await">
        <div className="await__badge" aria-hidden="true">
          <span className="await__badge-icon">!</span>
        </div>

        <p>
          You can contact the administration if you believe this decision
          was made in error.
        </p>

        {user && (
          <p className="await__email">
            Signed in as {user.email}
          </p>
        )}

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

export default ModeratorRejectedPage;