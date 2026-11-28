import { Navigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import AuthPage from "../pages/AuthPage";
import { nextAuthStep } from "../utils/nextAuthStep";

function VerifyEmailRoute() {
  const { user, isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return <p>Loading...</p>;
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  // Verified: continue to whatever comes next for this account type.
  if (user.emailVerified) {
    return <Navigate to={nextAuthStep(user) ?? "/"} replace />;
  }

  if (user.accountState !== "active") {
    return <Navigate to="/login" replace />;
  }

  return <AuthPage />;
}

export default VerifyEmailRoute;
