
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../auth/hooks/useAuth";
import { nextAuthStep } from "../../auth/utils/nextAuthStep";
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
    return <LoadingState fullPage message="Loading…" />;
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

    const target =
      pathname && pathname.startsWith("/") && !pathname.startsWith("//")
        ? `${pathname}${from?.search ?? ""}${from?.hash ?? ""}`
        : "/";

    return <Navigate to={target} replace />;
  }

  return <Outlet />;
}

export default OnboardingRoute;
