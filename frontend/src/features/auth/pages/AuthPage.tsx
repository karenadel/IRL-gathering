import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import AccountTypeCards from "../components/AccountTypeCards";
import LoginForm from "../components/LoginForm";
import Logo from "../../../shared/components/Logo";
import SignupForm from "../components/SignupForm";
import VerifyEmail from "../components/VerifyEmail";
import type {
  EmailVerificationResult,
  SignupAccountType,
} from "../types/auth.types";
import { useAuth } from "../hooks/useAuth";
import "./AuthPage.css";

type Mode = "login" | "signup";

// React 18's types don't know about `inert`, so it's spread in.
const inertIf = (off: boolean) =>
  off ? ({ inert: "" } as Record<string, unknown>) : {};

interface Props {
  /** Dev preview only: shows the code screen without a signed-in user. */
  previewEmail?: string;
}

function AuthPage({ previewEmail }: Props) {
  const { login, logout, user, applyUser } = useAuth();
  const location = useLocation();
  const { pathname } = location;
  const navigate = useNavigate();
  interface AuthPageRouterState {
    emailVerification?: EmailVerificationResult;
    from?: {
      pathname?: string;
      search?: string;
      hash?: string;
    };
  }

  const routeState = location.state as AuthPageRouterState | null;
  const verificationState = routeState;
  // Remember which path the type was picked on, so it resets when the path changes.
  const [picked, setPicked] = useState<{ type: SignupAccountType; path: string } | null>(null);

  // The URL is the source of truth. /signup and the code screen use the right-hand
  // panel; everything else uses the left.
  const onVerify = pathname === "/verify-email" || previewEmail !== undefined;
  const signup = pathname === "/signup" || onVerify;
  const verifyEmail = previewEmail ?? user?.email;

  // Switching modes or using back/forward returns to the account type picker.
  const type = picked && picked.path === pathname ? picked.type : null;

  async function go(next: Mode) {
    // Someone on the code screen is signed in, so "Log in" means switching account.
    if (next === "login" && onVerify && previewEmail === undefined) {
      await logout();
    }

    navigate(next === "signup" ? "/signup" : "/login", {
      state: routeState?.from ? { from: routeState.from } : undefined,
    });
  }

  async function handleLogin(email: string, password: string) {
    await login({ email, password });
  }

  return (
    <div className={`auth ${signup ? "is-signup" : ""}`}>
      {/* One fixed logo; it recolors when the dark panel slides under it */}
      <Link to="/" className="auth-logo" aria-label="IRL home">
        <Logo />
      </Link>

      <main className="auth-box">
        {/* Log in */}
        <section className="auth-panel auth-login" {...inertIf(signup)}>
          <div className="auth-panel__inner">
            <h1>Log in</h1>
            <p className="form-intro">
              See what’s on this week and pick up where you left off.
            </p>
            <LoginForm onLogin={handleLogin} />
            <p className="auth-switch">
              New to IRL?{" "}
              <button type="button" className="link" onClick={() => go("signup")}>
                Sign up
              </button>
            </p>
          </div>
        </section>

        {/* Sign up */}
        <section className="auth-panel auth-signup" {...inertIf(!signup)}>
          <div className="auth-panel__inner">
            {onVerify ? (
              verifyEmail && (
                <VerifyEmail
                  email={verifyEmail}
                  initialDeliveryFailed={
                    verificationState?.emailVerification?.status === "failed"
                  }
                />
              )
            ) : (
              <>
                {type === null ? (
                  <>
                    <h1>Join IRL</h1>
                    <p className="form-intro">First, tell us how you’ll use it.</p>
                    <AccountTypeCards onPick={(t) => setPicked({ type: t, path: pathname })} />
                  </>
                ) : (
                  <SignupForm
                    key={type}
                    type={type}
                    onBack={() => setPicked(null)}
                    onRegistered={(user, emailVerification) => {
                      // Every new account goes to the code screen.
                      applyUser(user);
                      navigate("/verify-email", {
                        state: {
                          emailVerification,
                          ...(routeState?.from ? { from: routeState.from } : {}),
                        },
                      });
                    }}
                  />
                )}
                <p className="auth-switch">
                  Already have an account?{" "}
                  <button type="button" className="link" onClick={() => go("login")}>
                    Log in
                  </button>
                </p>
              </>
            )}
          </div>
        </section>

        {/* Sliding side panel (hidden on mobile) */}
        <aside className="auth-overlay">
          <div className="auth-ov auth-ov--login" {...inertIf(signup)}>
            <h2>Good to have you back.</h2>
            <p>New here? Pick an account type and you’re set up in a minute.</p>
            <button type="button" className="auth-ov__btn" onClick={() => go("signup")}>
              Sign up
            </button>
          </div>
          <div className="auth-ov auth-ov--signup" {...inertIf(!signup)}>
            <h2>Plans that happen in person.</h2>
            <p>Log in to see which outings still have room.</p>
            <button type="button" className="auth-ov__btn" onClick={() => go("login")}>
              Log in
            </button>
          </div>
        </aside>
      </main>
    </div>
  );
}

export default AuthPage;