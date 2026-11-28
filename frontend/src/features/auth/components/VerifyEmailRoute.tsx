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

  // Moderators waiting for approval still verify their email first.
  if (user.accountState !== "active" && user.accountState !== "pending_approval") {
    return <Navigate to="/login" replace />;
  }

  return <AuthPage />;
}

export default VerifyEmailRoute;
