import { Link, useNavigate } from "react-router-dom";

import { useAuth } from "../hooks/useAuth";
import { accountRestrictionInfo } from "../utils/accountRestriction";
import type { ApiError } from "../../../shared/utils/getErrorMessage";
import Logo from "../../../shared/components/Logo";
import "../../../styles/auth.css";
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
    <div className="auth-root" data-mode="login">
      <div className="auth-bg" aria-hidden="true">
        <div className="auth-bg-img" />
      </div>
      <Link className="auth-brand" to="/login" aria-label="irl home">
        <Logo tone="light" />
      </Link>
      <main className="auth-stage">
        <section className="auth-promo auth-promo--login">
          <h2>{title}</h2>
          <p>{intro}</p>
        </section>
        <div className="auth-glass">
          <div className="auth-stack">
            <div className="auth-content">
              <div className="await">
                <div className="await__header">
                  <div className="await__badge await__badge--warn" aria-hidden="true">
                    <span className="await__badge-icon">!</span>
                  </div>
                  <div>
                    <h1 className="auth-title">{title}</h1>
                    <p className="auth-lead">{intro}</p>
                  </div>
                </div>

                {details.map((line) => (
                  <p key={line} className="await__body">
                    {line}
                  </p>
                ))}

                <div className="auth-stack-actions">
                  <button
                    type="button"
                    className="auth-btn auth-btn--ghost"
                    onClick={handleLogout}
                  >
                    Log out
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default RestrictedAccountPage;
