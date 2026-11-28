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
      | { from?: { pathname?: string } }
      | null;

    return (
      <Navigate
        to={state?.from?.pathname || "/"}
        replace
      />
    );
  }

  return <Outlet />;
}

export default GuestRoute;
