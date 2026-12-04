import { Outlet, useLocation, Link } from "react-router-dom";

import GenericSidebar from "../../../shared/components/Sidebar/GenericSidebar";
import ProfileAvatar from "../../../shared/components/ProfileAvatar";
import {
  getOrganizerPageMeta,
  organizerNavItems,
  organizerWorkspaceLabel,
} from "../config/OrganizerSidebar";
import { useAuth } from "../../auth/hooks/useAuth";
import "./organizer-layout.css";

function OrganizerLayout() {
  const { logout, user } = useAuth();
  const location = useLocation();

  const currentPage = getOrganizerPageMeta(location.pathname);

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
            <b>{currentPage.title}</b>
          </div>

          <Link
            to="/organizer/account"
            className="organizer-profile-link"
            aria-label="Go to account profile"
            title="Account profile"
          >
            <ProfileAvatar name={user?.fullName} />
          </Link>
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