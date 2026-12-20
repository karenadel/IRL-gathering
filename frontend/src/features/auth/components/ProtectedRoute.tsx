import { Navigate, Outlet, useLocation } from "react-router-dom";
import { lazy } from "react";

import { useAuth } from "../hooks/useAuth";
import { nextAuthStep } from "../utils/nextAuthStep";
import { accountRestrictionInfo } from "../utils/accountRestriction";
import { LoadingState } from "../../../shared/components/PageState";
const RestrictedAccountPage = lazy(() => import("../pages/RestrictedAccountPage"));

const ProtectedRoute = () => {
  const { user, isAuthenticated, isLoading, authError } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <LoadingState fullPage message="Checking your session…" />;
  }

  if (accountRestrictionInfo(authError)) {
    return <RestrictedAccountPage error={authError} />;
  }

  if (authError) {
    return <p>{authError.message}</p>;
  }

  if (!isAuthenticated) {
    // Never send the user back into /change-password after they log back in.
    const state =
      location.pathname === "/change-password" ? undefined : { from: location };
    return <Navigate to="/login" replace state={state} />;
  }

  const step = user ? nextAuthStep(user) : "/verify-email";

  if (step) {
    return (
      <Navigate
        to={step}
        replace
        state={{
          from: {
            pathname: location.pathname,
            search: location.search,
            hash: location.hash,
          },
        }}
      />
    );
  }

  return <Outlet />;
};

export default ProtectedRoute;
