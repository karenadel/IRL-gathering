import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { nextAuthStep } from "../utils/nextAuthStep";

function GuestRoute() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <p>Loading...</p>;
  }

  if (isAuthenticated && user) {
    // Signed in but not finished (code, approval, onboarding): send them there.
    const step = nextAuthStep(user);
    if (step) {
      return <Navigate to={step} replace />;
    }

    const state = location.state as
      | { from?: { pathname?: string; search?: string; hash?: string } }
      | null;

    // Only in-app paths are accepted, so this cannot become an open redirect.
    const from = state?.from;
    const pathname = from?.pathname;
    const target =
      pathname && pathname.startsWith("/") && !pathname.startsWith("//")
        ? `${pathname}${from?.search ?? ""}${from?.hash ?? ""}`
        : "/";

    return <Navigate to={target} replace />;
  }

  return <Outlet />;
}

export default GuestRoute;
