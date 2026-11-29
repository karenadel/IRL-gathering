import { Outlet, useLocation, Link } from "react-router-dom";

import GenericSidebar from "../../../shared/components/Sidebar/GenericSidebar";
import {
  organizerNavItems,
  organizerWorkspaceLabel,
} from "../config/OrganizerSidebar";
import { useAuth } from "../../auth/hooks/useAuth";
import "./organizer-layout.css";

const pageTitles: Record<string, string> = {
  "/organizer/announcements": "My Announcements",
  "/organizer/announcements/new": "Add Announcement",
  "/organizer/organization": "Organization Profile",
  "/organizer/account": "Account Profile",
};

function OrganizerLayout() {
  const { logout, user } = useAuth();
  const location = useLocation();

  const currentTitle =
    pageTitles[location.pathname] ?? "Organizer Workspace";

  const initials = user?.fullName
    ? user.fullName
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0])
        .join("")
        .toUpperCase()
    : "OR";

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
          <h2>{currentTitle}</h2>

          <Link
            to="/organizer/account"
            className="organizer-profile-link"
            aria-label="Go to account profile"
            title="Account profile"
          >
            {initials}
          </Link>
        </header>

        <main className="organizer-content">
          <Outlet />
        </main>

        <footer className="organizer-footer">
          <p>IRL - Gathering</p>
        </footer>
      </div>
    </div>
  );
}

export default OrganizerLayout;