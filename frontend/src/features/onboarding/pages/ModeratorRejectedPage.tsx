import { useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/hooks/useAuth";
import { AuthScene } from "../../../components/auth/AuthLayout";
import NotificationBell from "../../notifications/NotificationBell";
import "./OnboardingPages.css";

function ModeratorRejectedPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  return (
    <>
      <AuthScene
        mode="login"
        promo={{
          title: "Application not approved.",
          body: "Unfortunately, your request for moderator access was not approved.",
        }}
      />

      <div className="await">
        <div className="await__header">
          <div className="await__badge await__badge--warn" aria-hidden="true">
            <span className="await__badge-icon">!</span>
          </div>
          <div>
            <h1 className="auth-title">Moderator request declined.</h1>
            <p className="auth-lead">
              Your request for moderator access was not approved.
            </p>
          </div>
        </div>

        <p className="await__body">
          You can contact the administration if you believe this decision was
          made in error.
        </p>

        {user && (
          <p className="await__account">
            Signed in as <strong>{user.email}</strong>
          </p>
        )}

        <div className="auth-stack-actions">
          {user?.role === "moderator" && <NotificationBell />}
          <button
            type="button"
            className="auth-btn auth-btn--ghost"
            onClick={handleLogout}
          >
            Log out
          </button>
        </div>
      </div>
    </>
  );
}

export default ModeratorRejectedPage;
