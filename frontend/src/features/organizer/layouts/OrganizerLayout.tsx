import { Outlet, Link } from "react-router-dom";

import GenericSidebar from "../../../shared/components/Sidebar/GenericSidebar";
import ProfileAvatar from "../../../shared/components/ProfileAvatar";
import {
  organizerNavItems,
  organizerWorkspaceLabel,
} from "../config/OrganizerSidebar";
import { useAuth } from "../../auth/hooks/useAuth";
import "../components/ui/organizer-ui.css";
import "./organizer-layout.css";

function roleLabel(role: string | undefined): string {
  if (role === "administrator") return "Admin";
  if (role === "moderator") return "Moderator";
  if (role === "organizer") return "Organizer";
  return "Organizer";
}

function OrganizerLayout() {
  const { logout, user } = useAuth();
  const role = roleLabel(user?.role);
  const workspaceTitle = `${role} Workspace`;

  return (
    <div className="organizer-layout">
      <GenericSidebar
        navItems={organizerNavItems}
        workspaceLabel={organizerWorkspaceLabel}
        onSignOut={() => void logout()}
        resizable
      />

      <div className="organizer-main">
        <header className="organizer-topbar">
          <div className="organizer-topbar__crumb">
            <b>{workspaceTitle}</b>
          </div>

          <div className="organizer-topbar__account">
            <span className="organizer-topbar__role">
              {role}
            </span>

            <Link
              to="/profile"
              className="organizer-profile-link"
              aria-label="Go to your profile"
              title="Your profile"
            >
              <ProfileAvatar
                name={user?.fullName}
                imageUrl={user?.profilePhotoUrl}
              />
            </Link>
          </div>
        </header>

        <main className="organizer-content">
          <Outlet />
        </main>

        <footer className="organizer-footer">
          <p>IRL - Gathering</p>
          <em>In real life, together.</em>
        </footer>
      </div>
    </div>
  );
}

export default OrganizerLayout;
