
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import AuthPage from "../pages/AuthPage";
import { AuthScene } from "../../../components/auth/AuthLayout";
import { nextAuthStep } from "../utils/nextAuthStep";
import { LoadingState } from "../../../shared/components/PageState";

interface Destination {
  pathname?: string;
  search?: string;
  hash?: string;
}

interface RouterState {
  from?: Destination;
}

function VerifyEmailRoute() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  const state = location.state as RouterState | null;
  const from = state?.from;

  if (isLoading) {
    return (
      <>
        <AuthScene
          mode="signup"
          promo={{
            title: "Almost there.",
            body: "Enter the code we just emailed you to finish creating your account.",
          }}
        />
        <div className="auth-loading">
          <LoadingState message="Loading…" />
        </div>
      </>
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <Navigate
        to="/login"
        replace
        state={from ? { from } : undefined}
      />
    );
  }

  if (user.emailVerified) {
    const step = nextAuthStep(user);

    if (step) {
      return (
        <Navigate
          to={step}
          replace
          state={from ? { from } : undefined}
        />
      );
    }

    const pathname = from?.pathname;

    const target =
      pathname && pathname.startsWith("/") && !pathname.startsWith("//")
        ? `${pathname}${from?.search ?? ""}${from?.hash ?? ""}`
        : "/";

    return <Navigate to={target} replace />;
  }

  return <AuthPage />;
}

export default VerifyEmailRoute;
