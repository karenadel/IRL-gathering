
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../auth/hooks/useAuth";
import { nextAuthStep } from "../../auth/utils/nextAuthStep";
import { AuthScene } from "../../../components/auth/AuthLayout";
import { LoadingState } from "../../../shared/components/PageState";

interface Destination {
  pathname?: string;
  search?: string;
  hash?: string;
}

interface RouterState {
  from?: Destination;
}

function OnboardingRoute() {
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
            body: "Checking your account setup so we can take you to the right place.",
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

  const step = nextAuthStep(user);

  if (step !== location.pathname) {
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
    const isTransientAuthStep =
      pathname === "/change-password" ||
      pathname === "/verify-email" ||
      pathname === "/awaiting-approval" ||
      pathname === "/moderator-rejected" ||
      pathname?.startsWith("/onboarding");

    const target =
      pathname &&
      pathname.startsWith("/") &&
      !pathname.startsWith("//") &&
      !isTransientAuthStep
        ? `${pathname}${from?.search ?? ""}${from?.hash ?? ""}`
        : "/";

    return <Navigate to={target} replace />;
  }

  return <Outlet />;
}

export default OnboardingRoute;
