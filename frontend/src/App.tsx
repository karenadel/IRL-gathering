import { Routes, Route } from "react-router-dom";
import AuthPage from "./features/auth/pages/AuthPage";
import PasswordResetPage from "./features/auth/pages/PasswordResetPage";
import { useAuth } from "./features/auth/hooks/useAuth";

import ProtectedRoute from "./features/auth/components/ProtectedRoute";
import RoleRoute from "./features/auth/components/RoleRoute";
import VerifyEmailRoute from "./features/auth/components/VerifyEmailRoute";
import GuestRoute from "./features/auth/components/GuestRoute";
import OnboardingRoute from "./features/onboarding/components/OnboardingRoute";
import InterestsOnboardingPage from "./features/onboarding/pages/InterestsOnboardingPage";
import OrganizationSetupPage from "./features/onboarding/pages/OrganizationSetupPage";
import AwaitingApprovalPage from "./features/onboarding/pages/AwaitingApprovalPage";
import ProfilePage from "./features/profile/pages/ProfilePage";

function HomePage() {
  return <h1>IRL Gathering</h1>;
}



function AdminPage() {
  return <h1>Admin Dashboard</h1>;
}

function App() {
  const { authError } = useAuth();

  // A suspended account is authenticated but restricted, not signed out. Show
  // the existing suspended-account message on every route, including guest
  // routes such as /login and /signup.
  if (authError?.code === "ACCOUNT_SUSPENDED") {
    return <h1>Your account has been suspended.</h1>;
  }

  return (
    <Routes>
      <Route path="/" element={<HomePage />} />

      <Route element={<GuestRoute />}>
        <Route path="/login" element={<AuthPage />} />
        <Route path="/signup" element={<AuthPage />} />
        <Route path="/forgot-password" element={<PasswordResetPage />} />
      </Route>

      {/* Email verification */}
      <Route
        path="/verify-email"
        element={<VerifyEmailRoute />}
      />

      {/* Dev only: preview the code screen without a backend. Delete when the API is live. */}
      {import.meta.env.DEV && (
        <Route
          path="/preview/verify-email"
          element={<AuthPage previewEmail="you@eng-st.cu.edu.eg" />}
        />
      )}
      <Route element={<OnboardingRoute />}>
        <Route path="/onboarding/interests" element={<InterestsOnboardingPage />} />
        <Route path="/onboarding/organization" element={<OrganizationSetupPage />} />
        <Route path="/awaiting-approval" element={<AwaitingApprovalPage />} />
      </Route>

      {/* Dev only, delete when the API is live */}
      {import.meta.env.DEV && (
        <>
          <Route path="/preview/interests" element={<InterestsOnboardingPage />} />
          <Route path="/preview/organization" element={<OrganizationSetupPage />} />
          <Route path="/preview/awaiting-approval" element={<AwaitingApprovalPage />} />
        </>
      )}

      {/* Pages available only to authenticated, verified users */}

      <Route element={<ProtectedRoute />}>
        <Route path="/profile" element={<ProfilePage />} />

        <Route element={
          <RoleRoute allowedRoles={["administrator"]} />
        }>
          <Route path="/admin" element={<AdminPage />} />
        </Route>
      </Route>
    </Routes>
  );
}

export default App;
