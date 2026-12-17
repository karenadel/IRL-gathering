import { Outlet } from "react-router-dom";

import GenericSidebar from "../../../shared/components/Sidebar/GenericSidebar";
import WorkspaceActions from "../../notifications/WorkspaceActions";
import {
  organizerNavItems,
  organizerWorkspaceLabel,
} from "../config/OrganizerSidebar";
import { useAuth } from "../../auth/hooks/useAuth";
import "../components/ui/organizer-ui.css";
import "./organizer-layout.css";

function OrganizerLayout() {
  const { logout } = useAuth();

  return (
    <div className="organizer-layout">
      <GenericSidebar
        navItems={organizerNavItems}
        workspaceLabel={organizerWorkspaceLabel}
        onSignOut={() => void logout()}
        resizable
      />

      <div className="workspace-header-toolbar student-workspace-toolbar">
        <WorkspaceActions />
      </div>

      <div className="organizer-main">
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
