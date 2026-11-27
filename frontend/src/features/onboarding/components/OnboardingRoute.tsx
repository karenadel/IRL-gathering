import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../auth/hooks/useAuth";
import { nextAuthStep } from "../../auth/utils/nextAuthStep";

/**
 * Guards /onboarding/* and /awaiting-approval. A person may only be on the
 * screen that matches their next step; anyone else is sent where they belong.
 */
function OnboardingRoute() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const { pathname } = useLocation();

  if (isLoading) {
    return <p>Loading...</p>;
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  const step = nextAuthStep(user);
  if (step !== pathname) {
    return <Navigate to={step ?? "/"} replace />;
  }

  return <Outlet />;
}

export default OnboardingRoute;
