import { Link, Outlet } from "react-router-dom";

import GenericSidebar from "../../../shared/components/Sidebar/GenericSidebar";
import type { NavItem } from "../../../shared/components/Sidebar/sidebar.types";
import ProfileAvatar from "../../../shared/components/ProfileAvatar";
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
  const { logout, user } = useAuth();
  const topbarLabel =
    workspaceLabel.charAt(0).toUpperCase() +
    workspaceLabel.slice(1).toLowerCase();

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
            <b>{topbarLabel}</b>
          </div>

          <Link
            to="/profile"
            className="admin-profile-link"
            aria-label="Go to your profile"
            title="Your profile"
          >
            <ProfileAvatar name={user?.fullName} imageUrl={user?.profilePhotoUrl} />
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
