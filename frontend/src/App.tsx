
import { Routes, Route, Navigate } from "react-router-dom";
import AuthPage from "./features/auth/pages/AuthPage";
import { useAuth } from "./features/auth/hooks/useAuth";
import RestrictedAccountPage from "./features/auth/pages/RestrictedAccountPage";
import ProtectedRoute from "./features/auth/components/ProtectedRoute";
import RoleRoute from "./features/auth/components/RoleRoute";
import VerifyEmailRoute from "./features/auth/components/VerifyEmailRoute";
import GuestRoute from "./features/auth/components/GuestRoute";
import OnboardingRoute from "./features/onboarding/components/OnboardingRoute";
import InterestsOnboardingPage from "./features/onboarding/pages/InterestsOnboardingPage";
import OrganizationSetupPage from "./features/onboarding/pages/OrganizationSetupPage";
import AwaitingApprovalPage from "./features/onboarding/pages/AwaitingApprovalPage";
import ProfilePage from "./features/profile/pages/ProfilePage";
import ModeratorRejectedPage from "./features/onboarding/pages/ModeratorRejectedPage";
import ChangePasswordPage from "./features/auth/pages/ChangePasswordPage";
import PasswordResetPage from "./features/auth/pages/PasswordResetPage";
import OrganizerLayout from "./features/organizer/layouts/OrganizerLayout";
import MyAnnouncementsPage from "./features/organizer/pages/MyAnnouncementsPage";
import AddAnnouncementPage from "./features/organizer/pages/AddAnnouncementPage";
import EditAnnouncementPage from "./features/organizer/pages/EditAnnouncementPage";
import OrganizationProfilePage from "./features/organizer/pages/OrganizationProfilePage";
import OrganizerAccountPage from "./features/organizer/pages/OrganizerAccountPage";

import StudentHomePage from "./features/student-home/pages/StudentHomePage";
import CreateOutingPage from "./features/outings/pages/CreateOutingPage";

function HomePage() {
  return <h1>IRL Gathering</h1>;
}

function AdminPage() {
  return <h1>Admin Dashboard</h1>;
}

function App() {
  const { authError } = useAuth();

  // Show restriction message for suspended accounts.
  if (authError?.code === "ACCOUNT_SUSPENDED") {
    return <RestrictedAccountPage />;
  }

  return (
    <Routes>
      <Route path="/" element={<HomePage />} />

      {/* Guest routes */}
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

      {/* Onboarding */}
      <Route element={<OnboardingRoute />}>
        <Route
          path="/onboarding/interests"
          element={<InterestsOnboardingPage />}
        />
        <Route
          path="/onboarding/organization"
          element={<OrganizationSetupPage />}
        />
        <Route
          path="/awaiting-approval"
          element={<AwaitingApprovalPage />}
        />
        <Route
          path="/moderator-rejected"
          element={<ModeratorRejectedPage />}
        />
      </Route>

      {/* Development previews */}
      {import.meta.env.DEV && (
        <>
          <Route
            path="/preview/verify-email"
            element={<AuthPage previewEmail="you@eng-st.cu.edu.eg" />}
          />

          <Route
            path="/preview/interests"
            element={<InterestsOnboardingPage />}
          />

          <Route
            path="/preview/organization"
            element={<OrganizationSetupPage />}
          />

          <Route
            path="/preview/awaiting-approval"
            element={<AwaitingApprovalPage />}
          />

          <Route
            path="/preview/moderator-rejected"
            element={<ModeratorRejectedPage />}
          />

          <Route
            path="/preview/profile"
            element={<ProfilePage preview />}
          />

          <Route
            path="/preview/change-password"
            element={<ChangePasswordPage />}
          />

          <Route path="/preview/organizer" element={<OrganizerLayout />}>
            <Route
              index
              element={<Navigate to="announcements" replace />}
            />

            <Route
              path="announcements"
              element={<MyAnnouncementsPage />}
            />

            <Route
              path="announcements/new"
              element={<AddAnnouncementPage />}
            />

            <Route
              path="announcements/:id/edit"
              element={<EditAnnouncementPage />}
            />

            <Route
              path="organization"
              element={<OrganizationProfilePage />}
            />

            <Route
              path="account"
              element={<OrganizerAccountPage />}
            />
          </Route>
        </>
      )}

      {/* Student preview routes */}
      <Route
        path="/student/home"
        element={<StudentHomePage />}
      />

      <Route
        path="/student/outings/create"
        element={<CreateOutingPage />}
      />

      {/* Authenticated routes */}
      <Route element={<ProtectedRoute />}>
        <Route path="/profile" element={<ProfilePage />} />

        <Route
          path="/change-password"
          element={<ChangePasswordPage />}
        />

        {/* Admin routes */}
        <Route element={<RoleRoute allowedRoles={["administrator"]} />}>
          <Route path="/admin" element={<AdminPage />} />
        </Route>

        {/* Organizer routes */}
        <Route element={<RoleRoute allowedRoles={["organizer"]} />}>
          <Route path="/organizer" element={<OrganizerLayout />}>
            <Route
              index
              element={<Navigate to="announcements" replace />}
            />

            <Route
              path="announcements"
              element={<MyAnnouncementsPage />}
            />

            <Route
              path="announcements/new"
              element={<AddAnnouncementPage />}
            />

            <Route
              path="announcements/:id/edit"
              element={<EditAnnouncementPage />}
            />

            <Route
              path="organization"
              element={<OrganizationProfilePage />}
            />

            <Route
              path="account"
              element={<OrganizerAccountPage />}
            />
          </Route>
        </Route>
      </Route>
    </Routes>
  );
}

export default App;
