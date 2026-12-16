import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import AccountTypeCards from "../components/AccountTypeCards";
import LoginForm from "../components/LoginForm";
import SignupForm from "../components/SignupForm";
import VerifyEmail from "../components/VerifyEmail";
import { AuthScene, type AuthPromo } from "../../../components/auth/AuthLayout";
import type {
  EmailVerificationResult,
  SignupAccountType,
} from "../types/auth.types";
import { useAuth } from "../hooks/useAuth";

interface Props {
  /** Dev preview only: shows the code screen without a signed-in user. */
  previewEmail?: string;
}

function AuthPage({ previewEmail }: Props) {
  const { login, user, applyUser } = useAuth();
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
  const nextState = routeState?.from ? { from: routeState.from } : undefined;

  // Switching modes or using back/forward returns to the account type picker.
  const type = picked && picked.path === pathname ? picked.type : null;

  async function handleLogin(email: string, password: string) {
    await login({ email, password });
  }

  const promo: AuthPromo = onVerify
    ? {
        title: "Almost there.",
        body: "Enter the code we just emailed you to finish creating your account.",
      }
    : signup
      ? {
          title: "Your next plan starts here.",
          body: "Already a member? Log in and pick up where you left off.",
          cta: { label: "Log in", to: "/login", state: nextState },
        }
      : {
          title: "Good to have you back.",
          body: "New here? Pick an account type and you’re set up in a minute.",
          cta: { label: "Sign up", to: "/signup", state: nextState },
        };

  return (
    <>
      <AuthScene mode={signup ? "signup" : "login"} promo={promo} />

      {onVerify ? (
        verifyEmail && (
          <VerifyEmail
            email={verifyEmail}
            initialDeliveryFailed={
              verificationState?.emailVerification?.status === "failed"
            }
          />
        )
      ) : signup ? (
        <>
          <AccountTypeCards
            selected={type}
            onPick={(t) => setPicked({ type: t, path: pathname })}
          />
          {type === null ? (
            <>
              <h1 className="auth-title">Join IRL</h1>
              <p className="auth-lead">First, tell us how you’ll use it.</p>
            </>
          ) : (
            <SignupForm
              key={type}
              type={type}
              onBack={() => setPicked(null)}
              onRegistered={(newUser, emailVerification) => {
                // Every new account goes to the code screen.
                applyUser(newUser);
                navigate("/verify-email", {
                  state: {
                    emailVerification,
                    ...(routeState?.from ? { from: routeState.from } : {}),
                  },
                });
              }}
            />
          )}
          <p className="auth-foot">
            Already have an account?{" "}
            <Link to="/login" state={nextState} className="auth-link">
              Log in
            </Link>
          </p>
        </>
      ) : (
        <>
          <h1 className="auth-title">Log in</h1>
          <p className="auth-lead">
            See what’s on this week and pick up where you left off.
          </p>
          <LoginForm onLogin={handleLogin} />
        </>
      )}
    </>
  );
}

export default AuthPage;
