import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { getCurrentUser } from "../../auth/api/auth.api";
import { useAuth } from "../../auth/hooks/useAuth";
import { nextAuthStep } from "../../auth/utils/nextAuthStep";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import { AuthScene } from "../../../components/auth/AuthLayout";
import "./OnboardingPages.css";

function AwaitingApprovalPage() {
  const { user, applyUser, logout } = useAuth();
  const navigate = useNavigate();

  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleCheck() {
    setChecking(true);
    setNotice(null);
    setError(null);
    try {
      const { user: fresh } = await getCurrentUser();
      applyUser(fresh);
      // Approved: the route guard moves them on. Otherwise tell them nothing changed.
      if (nextAuthStep(fresh) === "/awaiting-approval") {
        setNotice("Still waiting. Check again a little later.");
      }
    } catch (err) {
      setError(getApiError(err).message);
    } finally {
      setChecking(false);
    }
  }

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  return (
    <>
      <AuthScene
        mode="signup"
        promo={{
          title: "Waiting for admin approval.",
          body: "Moderator access is granted by an administrator, so this takes a little longer than other accounts.",
        }}
      />

      <div className="await">
        <div className="await__header">
          <div className="await__badge" aria-hidden="true">
            <span className="await__badge-ring" />
            <span className="await__badge-icon">⏳</span>
          </div>
          <div>
            <h1 className="auth-title">Application in review.</h1>
            <p className="auth-lead">
              We’ll unlock moderator tools as soon as an admin approves your request.
            </p>
          </div>
        </div>

        <ol className="steps">
          <li className="steps__item steps__item--done">
            <span className="steps__marker" aria-hidden="true">✓</span>
            <div>
              <strong>Email verified</strong>
              {user && <p className="await__email">{user.email}</p>}
            </div>
          </li>
          <li className="steps__item steps__item--current" aria-current="step">
            <span className="steps__marker" aria-hidden="true">2</span>
            <div>
              <strong>
                Admin review <span className="await__pill">In progress</span>
              </strong>
              <p>An administrator is looking at your request.</p>
            </div>
          </li>
          <li className="steps__item">
            <span className="steps__marker" aria-hidden="true">3</span>
            <div>
              <strong>Start moderating</strong>
              <p>
                Come back and press “Check status” later, or log in again once an
                administrator has reviewed your request.
              </p>
            </div>
          </li>
        </ol>

        <div className="auth-stack-actions">
          <button
            type="button"
            className="auth-btn"
            onClick={handleCheck}
            disabled={checking}
          >
            {checking ? "Checking…" : "Check status"}
          </button>
          <button
            type="button"
            className="auth-btn auth-btn--ghost"
            onClick={handleLogout}
          >
            Log out
          </button>
        </div>

        {notice && (
          <p className="auth-alert auth-alert--ok" role="status">
            {notice}
          </p>
        )}
        {error && (
          <p className="auth-alert" role="alert">
            {error}
          </p>
        )}
      </div>
    </>
  );
}

export default AwaitingApprovalPage;