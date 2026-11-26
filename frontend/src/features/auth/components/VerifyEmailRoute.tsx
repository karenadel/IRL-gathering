import { Navigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
// import VerifyEmail from "./VerifyEmail";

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

  return (
    <div>
      <h1>Email Verification</h1>
      <p>Email verification is not implemented yet.</p>
      <p>Registered email: {user.email}</p>
    </div>
  );

//   return <VerifyEmail email={user.email} />;
}

export default VerifyEmailRoute;