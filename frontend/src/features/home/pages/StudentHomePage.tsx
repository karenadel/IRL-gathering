import { Link } from "react-router-dom";
import { useInvitations } from "../../invitations/invitation-context";

import { useAuth } from "../../auth/hooks/useAuth";
import OnboardingLayout from "../../onboarding/components/OnboardingLayout";

import "../../auth/components/AuthForm.css";

/**
 * Placeholder home for student accounts. The backend exposes no student
 * dashboard endpoint yet, so this deliberately links to the screens that do
 * exist instead of inventing activity data.
 */
function StudentHomePage() {
  const openInvitations = useInvitations();
  const { user } = useAuth();
  const firstName =
    user?.fullName?.trim().split(/\s+/)[0] ?? "there";

  return (
    <OnboardingLayout
      title="Your IRL home."
      intro={`Welcome back, ${firstName}. Student discovery and outings will live here once the student dashboard is built.`}
    >
      <p>
        For now, keep your account details up to date or change your password
        from the links below.
      </p>

      <p className="form-footer">
        <Link to="/student/quests" className="link">
          Browse quests and the leaderboard
        </Link>
      </p>

      <p className="form-footer">
        <button type="button" onClick={openInvitations} className="link">
          Review staff invitations
        </button>
      </p>

      <p className="form-footer">
        <Link to="/profile" className="link">
          Edit your profile
        </Link>
      </p>

      <p className="form-footer">
        <Link to="/change-password" className="link">
          Change password
        </Link>
      </p>
    </OnboardingLayout>
  );
}

export default StudentHomePage;
