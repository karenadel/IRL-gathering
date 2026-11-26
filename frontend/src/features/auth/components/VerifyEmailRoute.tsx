import { Navigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import AuthPage from "../pages/AuthPage";

function VerifyEmailRoute() {
  const { user, isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return <p>Loading...</p>;
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  if (user.emailVerified) {
    return <Navigate to="/" replace />;
  }

  if (user.accountState !== "active") {
    return <Navigate to="/login" replace />;
  }

  return <AuthPage />;
}

export default VerifyEmailRoute;