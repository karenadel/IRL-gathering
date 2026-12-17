import { Outlet, useLocation } from "react-router-dom";

import GenericSidebar from "../../../shared/components/Sidebar/GenericSidebar";
import WorkspaceActions from "../../notifications/WorkspaceActions";
import {
  getOrganizerPageMeta,
  organizerNavItems,
  organizerWorkspaceLabel,
} from "../config/OrganizerSidebar";
import { useAuth } from "../../auth/hooks/useAuth";
import "./organizer-layout.css";

function OrganizerLayout() {
  const { logout } = useAuth();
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

          <WorkspaceActions tone="dark" />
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
