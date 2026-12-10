import { Link, Outlet, useLocation } from "react-router-dom";

import GenericSidebar from "../../../shared/components/Sidebar/GenericSidebar";
import type { NavItem } from "../../../shared/components/Sidebar/sidebar.types";
import ProfileAvatar from "../../../shared/components/ProfileAvatar";
import { useAuth } from "../../auth/hooks/useAuth";
import {
  adminNavItems,
  adminWorkspaceLabel,
  getAdminPageMeta,
  type AdminPageConfig,
} from "../config/AdminSidebar";

import "../components/admin-ui.css";
import "./admin-layout.css";

interface AdminLayoutProps {
  navItems?: NavItem[];
  workspaceLabel?: string;
  getPageMeta?: (pathname: string) => AdminPageConfig;
}

function AdminLayout({
  navItems = adminNavItems,
  workspaceLabel = adminWorkspaceLabel,
  getPageMeta = getAdminPageMeta,
}: AdminLayoutProps = {}) {
  const { logout, user } = useAuth();
  const location = useLocation();
  const currentPage = getPageMeta(location.pathname);

  return (
    <div className="admin-layout">
      <GenericSidebar
        navItems={navItems}
        workspaceLabel={workspaceLabel}
        onSignOut={() => void logout()}
        resizable
      />

      <div className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar__crumb">
            <b>{currentPage.title}</b>
          </div>

          <Link
            to="/profile"
            className="admin-profile-link"
            aria-label="Go to your profile"
            title="Your profile"
          >
            <ProfileAvatar name={user?.fullName} />
          </Link>
        </header>

        <main className="admin-content">
          <Outlet />
        </main>

        <footer className="admin-footer">
          <p>IRL - Gathering</p>
          <em>In real life, together.</em>
        </footer>
      </div>
    </div>
  );
}

export default AdminLayout;
