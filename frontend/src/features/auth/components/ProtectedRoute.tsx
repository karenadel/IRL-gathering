import {
  Navigate,
  Outlet,
  useLocation,
} from "react-router-dom";

import { useAuth } from "../hooks/useAuth";
import { nextAuthStep } from "../utils/nextAuthStep";

const ProtectedRoute = () => {
  const {
    user,
    isAuthenticated,
    isLoading,
    authError,
  } = useAuth();

  const location = useLocation();

  if (isLoading) {
    return <p>Checking your session...</p>;
  }

  if (authError?.code === "ACCOUNT_SUSPENDED") {
    return <h1>Your account has been suspended.</h1>;
  }

  if (authError) {
    return <p>{authError.message}</p>;
  }

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location }}
      />
    );
  }
  // Code screen, waiting-for-approval, or onboarding still to do.
  const step = user ? nextAuthStep(user) : "/verify-email";
  if (step) {
    return <Navigate to={step} replace />;
  }

  return <Outlet />;
};

export default ProtectedRoute;
