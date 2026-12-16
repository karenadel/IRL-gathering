import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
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

function GuestRoute() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <LoadingState fullPage message="Loading…" />;
  }

  if (isAuthenticated && user) {
    const state = location.state as RouterState | null;
    const from = state?.from;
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

export default GuestRoute;
