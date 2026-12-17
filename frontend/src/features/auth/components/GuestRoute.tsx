import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { postLoginDestination } from "../utils/postLoginDestination";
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

    return <Navigate to={postLoginDestination(from)} replace />;
  }

  return <Outlet />;
}

export default GuestRoute;
