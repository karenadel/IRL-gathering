import { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";

const AuthPage = lazy(() => import("./features/auth/pages/AuthPage"));
const AuthLayout = lazy(() => import("./components/auth/AuthLayout"));
import { useAuth } from "./features/auth/hooks/useAuth";
import { nextAuthStep } from "./features/auth/utils/nextAuthStep";
import { accountRestrictionInfo } from "./features/auth/utils/accountRestriction";
const RestrictedAccountPage = lazy(() => import("./features/auth/pages/RestrictedAccountPage"));
const NotFoundPage = lazy(() => import("./shared/pages/NotFoundPage"));
const StudentQuestsPage = lazy(() => import("./features/quests/pages/StudentQuestsPage"));
const InvitationRedirect = lazy(() => import("./features/invitations/InvitationRedirect"));
const StaffSignupPage = lazy(() => import("./features/auth/pages/StaffSignupPage"));
import { LoadingState } from "./shared/components/PageState";
import ProtectedRoute from "./features/auth/components/ProtectedRoute";
import RoleRoute from "./features/auth/components/RoleRoute";
const VerifyEmailRoute = lazy(() => import("./features/auth/components/VerifyEmailRoute"));
import GuestRoute from "./features/auth/components/GuestRoute";

const OnboardingRoute = lazy(() => import("./features/onboarding/components/OnboardingRoute"));
const InterestsOnboardingPage = lazy(() => import("./features/onboarding/pages/InterestsOnboardingPage"));
const OrganizationSetupPage = lazy(() => import("./features/onboarding/pages/OrganizationSetupPage"));
const AwaitingApprovalPage = lazy(() => import("./features/onboarding/pages/AwaitingApprovalPage"));
const LiveProfilePage = lazy(() => import("./features/profile/pages/LiveProfilePage"));
const ProfilePreviewPage = lazy(() => import("./features/profile/pages/ProfilePreviewPage"));
const ModeratorRejectedPage = lazy(() => import("./features/onboarding/pages/ModeratorRejectedPage"));

const ChangePasswordPage = lazy(() => import("./features/auth/pages/ChangePasswordPage"));
const PasswordResetPage = lazy(() => import("./features/auth/pages/PasswordResetPage"));

const OrganizerLayout = lazy(() => import("./features/organizer/layouts/OrganizerLayout"));
const MyAnnouncementsPage = lazy(() => import("./features/organizer/pages/MyAnnouncementsPage"));
const AddAnnouncementPage = lazy(() => import("./features/organizer/pages/AddAnnouncementPage"));
const EditAnnouncementPage = lazy(() => import("./features/organizer/pages/EditAnnouncementPage"));
const OrganizationProfilePage = lazy(() => import("./features/organizer/pages/OrganizationProfilePage"));
const AdminLayout = lazy(() => import("./features/admin/layouts/AdminLayout"));
const AdminOverviewPage = lazy(() => import("./features/admin/pages/AdminOverviewPage"));
const AccountManagementPage = lazy(() => import("./features/admin/pages/AccountManagementPage"));
const StaffManagementPage = lazy(() => import("./features/admin/pages/StaffManagementPage"));
const ReportsModerationPage = lazy(() => import("./features/admin/pages/ReportsModerationPage"));
const InterestManagementPage = lazy(() => import("./features/admin/pages/InterestManagementPage"));
const VenueManagementPage = lazy(() => import("./features/admin/pages/VenueManagementPage"));
const QuestsBadgesPage = lazy(() => import("./features/admin/pages/QuestsBadgesPage"));
const StatisticsPage = lazy(() => import("./features/admin/pages/StatisticsPage"));

const ModeratorLayout = lazy(() => import("./features/moderator/layouts/ModeratorLayout"));
const ModeratorOverviewPage = lazy(() => import("./features/moderator/pages/ModeratorOverviewPage"));
const ModeratorVenueManagementPage = lazy(() => import("./features/moderator/pages/ModeratorVenueManagementPage"));
const ModeratorAnnouncementReviewPage = lazy(() => import("./features/moderator/pages/ModeratorAnnouncementReviewPage"));
const ModeratorOutingModerationPage = lazy(() => import("./features/moderator/pages/ModeratorOutingModerationPage"));
const ModeratorReportsModerationPage = lazy(() => import("./features/moderator/pages/ModeratorReportsModerationPage"));
const ModeratorAccountSanctionsPage = lazy(() => import("./features/moderator/pages/ModeratorAccountSanctionsPage"));

const StudentHomePage = lazy(() => import("./features/student-home/pages/StudentHomePage"));
const CreateOutingPage = lazy(() => import("./features/outings/pages/CreateOutingPage"));
const DiscoverOutingsPage = lazy(() => import("./features/outings/pages/DiscoverOutingsPage"));
const OutingDetailsPage = lazy(() => import("./features/outings/pages/OutingDetailsPage"));
const ManageOutingPage = lazy(() => import("./features/outings/pages/ManageOutingPage"));
const EditOutingPage = lazy(() => import("./features/outings/pages/EditOutingPage"));
const MyOutingsPage = lazy(() => import("./features/outings/pages/MyOutingsPage"));
const SavedOutingsPage = lazy(() => import("./features/outings/pages/SavedOutingsPage"));
const StudentPublicProfilePage = lazy(() => import("./features/outings/pages/StudentPublicProfilePage"));
const AnnouncementsPage = lazy(() => import("./features/announcements/pages/AnnouncementsPage"));
const MemoriesPage = lazy(() => import("./features/memories/pages/MemoriesPage"));
const YourWorldPage = lazy(() => import("./features/interests/pages/YourWorldPage"));
const OutingCarpoolPage = lazy(() => import("./features/carpool/pages/OutingCarpoolPage"));
const MyCarpoolsPage = lazy(() => import("./features/carpool/pages/MyCarpoolsPage"));
const LandingPage = lazy(() => import("./features/landing/pages/LandingPage"));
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
    return <LandingPage />;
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
    return <Suspense fallback={<LoadingState fullPage message="Loading…" />}><RestrictedAccountPage error={authError} /></Suspense>;
  }

  return (
    <Suspense fallback={<LoadingState fullPage message="Loading…" />}>
    <Routes>
      <Route path="/" element={<RoleHome />} />

      {/* Auth screens share the split photo/glass layout */}
      <Route element={<AuthLayout />}>
        <Route element={<GuestRoute />}>
          <Route path="/login" element={<AuthPage />} />
          <Route path="/signup" element={<AuthPage />} />
          <Route path="/staff-signup" element={<StaffSignupPage />} />
          <Route path="/forgot-password" element={<PasswordResetPage />} />
        </Route>

        <Route path="/verify-email" element={<VerifyEmailRoute />} />

        <Route element={<ProtectedRoute />}>
          <Route path="/change-password" element={<ChangePasswordPage />} />
        </Route>

        <Route element={<OnboardingRoute />}>
          <Route path="/onboarding/interests" element={<InterestsOnboardingPage />} />
          <Route path="/onboarding/organization" element={<OrganizationSetupPage />} />
          <Route path="/awaiting-approval" element={<AwaitingApprovalPage />} />
          <Route path="/moderator-rejected" element={<ModeratorRejectedPage />} />
        </Route>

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
            <Route path="/preview/interests" element={<InterestsOnboardingPage />} />
            <Route path="/preview/organization" element={<OrganizationSetupPage />} />
            <Route path="/preview/awaiting-approval" element={<AwaitingApprovalPage />} />
            <Route path="/preview/moderator-rejected" element={<ModeratorRejectedPage />} />
          </>
        )}
      </Route>

      {/* Development previews */}
      {import.meta.env.DEV && (
        <>
          <Route path="/preview/profile" element={<ProfilePreviewPage />} />

          {/* Student previews */}
          <Route path="/student/home" element={<StudentHomePage />} />
          <Route path="/student/outings/create" element={<CreateOutingPage />} />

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
            <Route path="announcements" element={<ModeratorAnnouncementReviewPage />} />
            <Route path="outings" element={<ModeratorOutingModerationPage />} />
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
          <Route path="/student/outings/:outingId/carpool" element={<OutingCarpoolPage />} />
          <Route path="/student/carpools" element={<MyCarpoolsPage />} />
          <Route path="/student/saved" element={<SavedOutingsPage />} />
          <Route path="/student/announcements" element={<AnnouncementsPage />} />
          <Route path="/student/memories" element={<MemoriesPage />} />
          <Route path="/student/community" element={<Navigate to="/student/memories" replace />} />
          <Route path="/student/profiles/:studentId" element={<StudentPublicProfilePage />} />
          <Route path="/student/profile" element={<Navigate to="/profile" replace />} />
          <Route path="/student/interests" element={<YourWorldPage />} />
          <Route path="/student/quests" element={<StudentQuestsPage />} />
        </Route>

        <Route path="/profile" element={<LiveProfilePage />} />
        <Route path="/invitations" element={<InvitationRedirect />} />

        {/* Admin routes */}
        <Route element={<RoleRoute allowedRoles={["administrator"]} />}>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<Navigate to="overview" replace />} />
            <Route path="overview" element={<AdminOverviewPage />} />
            <Route path="accounts" element={<AccountManagementPage />} />
            <Route path="staff" element={<StaffManagementPage />} />
            <Route path="reports" element={<ReportsModerationPage />} />
            <Route path="announcements" element={<ModeratorAnnouncementReviewPage />} />
            <Route path="outings" element={<ModeratorOutingModerationPage />} />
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
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
    </Suspense>
  );
}

export default App;
