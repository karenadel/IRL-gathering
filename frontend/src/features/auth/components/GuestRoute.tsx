import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

function GuestRoute() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <p>Loading...</p>;
  }

  if (isAuthenticated && user) {
    if (!user.emailVerified) {
      return <Navigate to="/verify-email" replace />;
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