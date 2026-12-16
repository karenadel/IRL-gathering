
import { Routes, Route, Navigate } from "react-router-dom";

import AuthPage from "./features/auth/pages/AuthPage";
import AuthLayout from "./components/auth/AuthLayout";
import { useAuth } from "./features/auth/hooks/useAuth";
import { nextAuthStep } from "./features/auth/utils/nextAuthStep";
import { accountRestrictionInfo } from "./features/auth/utils/accountRestriction";
import RestrictedAccountPage from "./features/auth/pages/RestrictedAccountPage";
import StudentQuestsPage from "./features/quests/pages/StudentQuestsPage";
import InvitationsPage from "./features/invitations/pages/InvitationsPage";
import { LoadingState } from "./shared/components/PageState";
import ProtectedRoute from "./features/auth/components/ProtectedRoute";
import RoleRoute from "./features/auth/components/RoleRoute";
import VerifyEmailRoute from "./features/auth/components/VerifyEmailRoute";
import GuestRoute from "./features/auth/components/GuestRoute";

import OnboardingRoute from "./features/onboarding/components/OnboardingRoute";
import InterestsOnboardingPage from "./features/onboarding/pages/InterestsOnboardingPage";
import OrganizationSetupPage from "./features/onboarding/pages/OrganizationSetupPage";
import AwaitingApprovalPage from "./features/onboarding/pages/AwaitingApprovalPage";
import LiveProfilePage from "./features/profile/pages/LiveProfilePage";
import ProfilePreviewPage from "./features/profile/pages/ProfilePreviewPage";
import ModeratorRejectedPage from "./features/onboarding/pages/ModeratorRejectedPage";

import ChangePasswordPage from "./features/auth/pages/ChangePasswordPage";
import PasswordResetPage from "./features/auth/pages/PasswordResetPage";

import OrganizerLayout from "./features/organizer/layouts/OrganizerLayout";
import MyAnnouncementsPage from "./features/organizer/pages/MyAnnouncementsPage";
import AddAnnouncementPage from "./features/organizer/pages/AddAnnouncementPage";
import EditAnnouncementPage from "./features/organizer/pages/EditAnnouncementPage";
import OrganizationProfilePage from "./features/organizer/pages/OrganizationProfilePage";
import AdminLayout from "./features/admin/layouts/AdminLayout";
import AdminOverviewPage from "./features/admin/pages/AdminOverviewPage";
import AccountManagementPage from "./features/admin/pages/AccountManagementPage";
import StaffManagementPage from "./features/admin/pages/StaffManagementPage";
import ReportsModerationPage from "./features/admin/pages/ReportsModerationPage";
import InterestManagementPage from "./features/admin/pages/InterestManagementPage";
import VenueManagementPage from "./features/admin/pages/VenueManagementPage";
import QuestsBadgesPage from "./features/admin/pages/QuestsBadgesPage";
import StatisticsPage from "./features/admin/pages/StatisticsPage";

import ModeratorLayout from "./features/moderator/layouts/ModeratorLayout";
import ModeratorOverviewPage from "./features/moderator/pages/ModeratorOverviewPage";
import ModeratorVenueManagementPage from "./features/moderator/pages/ModeratorVenueManagementPage";
import ModeratorAnnouncementReviewPage from "./features/moderator/pages/ModeratorAnnouncementReviewPage";
import ModeratorOutingModerationPage from "./features/moderator/pages/ModeratorOutingModerationPage";
import ModeratorReportsModerationPage from "./features/moderator/pages/ModeratorReportsModerationPage";
import ModeratorAccountSanctionsPage from "./features/moderator/pages/ModeratorAccountSanctionsPage";

import StudentHomePage from "./features/student-home/pages/StudentHomePage";
import CreateOutingPage from "./features/outings/pages/CreateOutingPage";
import DiscoverOutingsPage from "./features/outings/pages/DiscoverOutingsPage";
import OutingDetailsPage from "./features/outings/pages/OutingDetailsPage";
import ManageOutingPage from "./features/outings/pages/ManageOutingPage";
import EditOutingPage from "./features/outings/pages/EditOutingPage";
import MyOutingsPage from "./features/outings/pages/MyOutingsPage";
import SavedOutingsPage from "./features/outings/pages/SavedOutingsPage";
import StudentPublicProfilePage from "./features/outings/pages/StudentPublicProfilePage";

/**
 * "/" resolves to the signed-in user's home. Onboarding and approval steps win
 * first so a user can never jump over them; signed-out visitors keep the public
 * landing page.
 */
function RoleHome() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <LoadingState fullPage message="Loading…" />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const step = nextAuthStep(user);
  if (step) {
    return <Navigate to={step} replace />;
  }

  switch (user.role) {
    case "administrator":
      return <Navigate to="/admin/overview" replace />;
    case "moderator":
      return <Navigate to="/moderator/overview" replace />;
    case "organizer":
      return <Navigate to="/organizer/announcements" replace />;
    default:
      return <Navigate to="/student/home" replace />;
  }
}

function App() {
  const { authError } = useAuth();

  // Only known account-restriction codes replace the whole app.
  if (accountRestrictionInfo(authError)) {
    return <RestrictedAccountPage error={authError} />;
  }

  return (
    <Routes>
      <Route path="/" element={<RoleHome />} />

      {/* Guest routes */}
      <Route element={<GuestRoute />}>
        <Route path="/login" element={<AuthPage />} />
        <Route path="/signup" element={<AuthPage />} />
        <Route path="/forgot-password" element={<PasswordResetPage />} />
      </Route>

      {/* Email verification */}
      <Route path="/verify-email" element={<VerifyEmailRoute />} />

      {/* Onboarding */}
      <Route element={<AuthLayout />}>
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

        {/* Dev only: preview auth screens without a backend. Delete when the API is live. */}
        {import.meta.env.DEV && (
          <>
            <Route
              path="/preview/verify-email"
              element={<AuthPage previewEmail="you@eng-st.cu.edu.eg" />}
            />
            <Route
              path="/preview/change-password"
              element={<ChangePasswordPage />}
            />
          </>
        )}

        <Route element={<ProtectedRoute />}>
          </Route>
      </Route>

      <Route element={<OnboardingRoute />}>
        <Route path="/onboarding/interests" element={<InterestsOnboardingPage />} />
        <Route path="/onboarding/organization" element={<OrganizationSetupPage />} />
        <Route path="/awaiting-approval" element={<AwaitingApprovalPage />} />
        <Route path="/moderator-rejected" element={<ModeratorRejectedPage />} />
      </Route>

      {/* Development previews */}
      {import.meta.env.DEV && (
        <>
          <Route
            path="/preview/verify-email"
            element={<AuthPage previewEmail="you@eng-st.cu.edu.eg" />}
          />
          <Route path="/preview/interests" element={<InterestsOnboardingPage />} />
          <Route path="/preview/organization" element={<OrganizationSetupPage />} />
          <Route path="/preview/awaiting-approval" element={<AwaitingApprovalPage />} />
          <Route path="/preview/moderator-rejected" element={<ModeratorRejectedPage />} />
          <Route path="/preview/profile" element={<ProfilePreviewPage />} />
          <Route path="/preview/change-password" element={<ChangePasswordPage />} />

          {/* Student previews */}
          <Route path="/student/home" element={<StudentHomePage />} />
          <Route path="/student/outings/create" element={<CreateOutingPage />} />
      {/* Dev only, delete when the API is live */}
      {/* Dev only: preview pages without going through authentication/role guards */}
{import.meta.env.DEV && (
  <>
    {/* Onboarding previews */}
    <Route
      path="/preview/interests"
      element={<InterestsOnboardingPage />}
    />

          {/* Organizer preview */}
          <Route path="/preview/organizer" element={<OrganizerLayout />}>
            <Route index element={<Navigate to="announcements" replace />} />
            <Route path="announcements" element={<MyAnnouncementsPage />} />
            <Route path="announcements/new" element={<AddAnnouncementPage />} />
            <Route path="announcements/:id/edit" element={<EditAnnouncementPage />} />
            <Route path="organization" element={<OrganizationProfilePage />} />
            <Route path="account" element={<Navigate to="/preview/profile" replace />} />
          </Route>

          {/* Admin preview */}
          <Route path="/preview/admin" element={<AdminLayout />}>
            <Route index element={<Navigate to="overview" replace />} />
            <Route path="overview" element={<AdminOverviewPage />} />
            <Route path="accounts" element={<AccountManagementPage />} />
            <Route path="staff" element={<StaffManagementPage />} />
            <Route path="reports" element={<ReportsModerationPage />} />
            <Route path="interests" element={<InterestManagementPage />} />
            <Route path="venues" element={<VenueManagementPage />} />
            <Route path="quests" element={<QuestsBadgesPage />} />
            <Route path="quests/badges" element={<QuestsBadgesPage />} />
            <Route path="statistics" element={<StatisticsPage />} />
          </Route>

          {/* Moderator preview */}
          <Route path="/preview/moderator" element={<ModeratorLayout />}>
            <Route index element={<Navigate to="overview" replace />} />
            <Route path="overview" element={<ModeratorOverviewPage />} />
            <Route path="venues" element={<ModeratorVenueManagementPage />} />
            <Route path="announcements" element={<ModeratorAnnouncementReviewPage />} />
            <Route path="outings" element={<ModeratorOutingModerationPage />} />
            <Route path="reports" element={<ModeratorReportsModerationPage />} />
            <Route path="sanctions" element={<ModeratorAccountSanctionsPage />} />
          </Route>
        </>
      )}
    <Route
      path="/preview/moderator-rejected"
      element={<ModeratorRejectedPage />}
    />

    {/* Profile previews */}
    <Route
      path="/preview/profile"
      element={<ProfilePreviewPage />}
    />

    {/* Organizer dashboard preview */}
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
        element={<Navigate to="/preview/profile" replace />}
      />
    </Route>

    {/* Admin dashboard preview */}
    <Route path="/preview/admin" element={<AdminLayout />}>
      <Route index element={<Navigate to="overview" replace />} />
      <Route path="overview" element={<AdminOverviewPage />} />
      <Route path="accounts" element={<AccountManagementPage />} />
      <Route path="staff" element={<StaffManagementPage />} />
      <Route path="reports" element={<ReportsModerationPage />} />
      <Route path="interests" element={<InterestManagementPage />} />
      <Route path="venues" element={<VenueManagementPage />} />
      <Route path="quests" element={<QuestsBadgesPage />} />
      <Route path="quests/badges" element={<QuestsBadgesPage />} />
      <Route path="statistics" element={<StatisticsPage />} />
    </Route>

    {/* Moderator dashboard preview */}
    <Route path="/preview/moderator" element={<ModeratorLayout />}>
      <Route index element={<Navigate to="overview" replace />} />
      <Route path="overview" element={<ModeratorOverviewPage />} />
      <Route path="venues" element={<ModeratorVenueManagementPage />} />
      <Route path="announcements" element={<ModeratorAnnouncementReviewPage />}/>
      <Route path="outings" element={<ModeratorOutingModerationPage />} />
      <Route path="reports" element={<ModeratorReportsModerationPage />} />
      <Route path="sanctions" element={<ModeratorAccountSanctionsPage />} />
    </Route>
  </>
)}
      {/* Pages available only to authenticated, verified users */}

      {/* Authenticated routes */}
      <Route element={<ProtectedRoute />}>
        <Route element={<RoleRoute allowedRoles={["student"]} />}>
          <Route path="/home" element={<Navigate to="/student/home" replace />} />
          <Route path="/student/home" element={<StudentHomePage />} />
          <Route path="/student/discover" element={<DiscoverOutingsPage />} />
          <Route path="/student/outings" element={<MyOutingsPage />} />
          <Route path="/student/outings/create" element={<CreateOutingPage />} />
          <Route path="/student/outings/:outingId" element={<OutingDetailsPage />} />
          <Route path="/student/outings/:outingId/manage" element={<ManageOutingPage />} />
          <Route path="/student/outings/:outingId/edit" element={<EditOutingPage />} />
          <Route path="/student/saved" element={<SavedOutingsPage />} />
          <Route path="/student/profiles/:studentId" element={<StudentPublicProfilePage />} />
          <Route path="/student/profile" element={<Navigate to="/profile" replace />} />
          <Route path="/student/quests" element={<StudentQuestsPage />} />
        </Route>

        <Route path="/profile" element={<LiveProfilePage />} />
        <Route path="/invitations" element={<InvitationsPage />} />
        <Route path="/change-password" element={<ChangePasswordPage />} />

        {/* Admin routes */}
        <Route element={<RoleRoute allowedRoles={["administrator"]} />}>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<Navigate to="overview" replace />} />
            <Route path="overview" element={<AdminOverviewPage />} />
            <Route path="accounts" element={<AccountManagementPage />} />
            <Route path="staff" element={<StaffManagementPage />} />
            <Route path="reports" element={<ReportsModerationPage />} />
            <Route path="interests" element={<InterestManagementPage />} />
            <Route path="venues" element={<VenueManagementPage />} />
            <Route path="quests" element={<QuestsBadgesPage />} />
            <Route path="quests/badges" element={<QuestsBadgesPage />} />
            <Route path="statistics" element={<StatisticsPage />} />
          </Route>
        </Route>

        {/* Moderator routes */}
        <Route element={<RoleRoute allowedRoles={["moderator"]} />}>
          <Route path="/moderator" element={<ModeratorLayout />}>
            <Route index element={<Navigate to="overview" replace />} />
            <Route path="overview" element={<ModeratorOverviewPage />} />
            <Route path="venues" element={<ModeratorVenueManagementPage />} />
            <Route path="announcements" element={<ModeratorAnnouncementReviewPage />} />
            <Route path="outings" element={<ModeratorOutingModerationPage />} />
            <Route
              path="reports"
              element={<ModeratorReportsModerationPage />}
            />
            <Route
              path="sanctions"
              element={<ModeratorAccountSanctionsPage />}
            />
          </Route>
        </Route>

        {/* Organizer routes */}
        <Route element={<RoleRoute allowedRoles={["organizer"]} />}>
          <Route path="/organizer" element={<OrganizerLayout />}>
            <Route index element={<Navigate to="announcements" replace />} />
            <Route path="announcements" element={<MyAnnouncementsPage />} />
            <Route path="announcements/new" element={<AddAnnouncementPage />} />
            <Route path="announcements/:id/edit" element={<EditAnnouncementPage />} />
            <Route path="organization" element={<OrganizationProfilePage />} />
            <Route path="account" element={<Navigate to="/profile" replace />} />
          </Route>
        </Route>
      </Route>
    </Routes>
  );
}

export default App;
