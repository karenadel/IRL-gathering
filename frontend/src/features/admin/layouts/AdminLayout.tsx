import { Outlet } from "react-router-dom";
import { Suspense } from "react";
import { LoadingState } from "../../../shared/components/PageState";

import GenericSidebar from "../../../shared/components/Sidebar/GenericSidebar";
import WorkspaceFooter from "../../../shared/components/WorkspaceFooter";
import type { NavItem } from "../../../shared/components/Sidebar/sidebar.types";
import WorkspaceActions from "../../notifications/WorkspaceActions";
import PageThemeToggle from "../../../shared/theme/PageThemeToggle";
import { useAuth } from "../../auth/hooks/useAuth";
import {
  adminNavItems,
  adminWorkspaceLabel,
} from "../config/AdminSidebar";

import "../components/admin-ui.css";
import "./admin-layout.css";

interface AdminLayoutProps {
  navItems?: NavItem[];
  workspaceLabel?: string;
}

function AdminLayout({
  navItems = adminNavItems,
  workspaceLabel = adminWorkspaceLabel,
}: AdminLayoutProps = {}) {
  const { logout } = useAuth();

  return (
    <div className="admin-layout">
      <div className="admin-layout__sidebar">
        <GenericSidebar
          navItems={navItems}
          workspaceLabel={workspaceLabel}
          onSignOut={() => void logout()}
          resizable
          tone="quiet"
        />
      </div>

      <div className="workspace-header-toolbar student-workspace-toolbar">
        <WorkspaceActions />
      </div>

      <div className="admin-main">
        <PageThemeToggle />

        <main className="admin-content">
          <Suspense fallback={<LoadingState message="Loading…" />}><Outlet /></Suspense>
        </main>

        <WorkspaceFooter className="irl-workspace-footer--admin" />
      </div>
    </div>
  );
}

export default AdminLayout;
