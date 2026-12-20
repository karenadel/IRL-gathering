import { Outlet } from "react-router-dom";
import { Suspense } from "react";
import { LoadingState } from "../../../shared/components/PageState";

import GenericSidebar from "../../../shared/components/Sidebar/GenericSidebar";
import WorkspaceFooter from "../../../shared/components/WorkspaceFooter";
import WorkspaceActions from "../../notifications/WorkspaceActions";
import PageThemeToggle from "../../../shared/theme/PageThemeToggle";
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
        tone="full"
      />

      <div className="workspace-header-toolbar student-workspace-toolbar">
        <WorkspaceActions />
      </div>

      <div className="organizer-main">
        <PageThemeToggle />

        <main className="organizer-content">
          <Suspense fallback={<LoadingState message="Loading…" />}><Outlet /></Suspense>
        </main>

        <WorkspaceFooter className="irl-workspace-footer--organizer" />
      </div>
    </div>
  );
}

export default OrganizerLayout;
