import { useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import { Menu, X } from "lucide-react";

import GenericSidebar from "../../../shared/components/Sidebar/GenericSidebar";
import type { NavItem } from "../../../shared/components/Sidebar/sidebar.types";
import WorkspaceActions from "../../notifications/WorkspaceActions";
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
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    if (!mobileNavOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileNavOpen(false);
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [mobileNavOpen]);

  return (
    <div
      className={`admin-layout ${
        mobileNavOpen ? "admin-layout--nav-open" : ""
      }`}
    >
      <button
        type="button"
        className="workspace-mobile-menu"
        aria-label={mobileNavOpen ? "Close navigation" : "Open navigation"}
        aria-expanded={mobileNavOpen}
        onClick={() => setMobileNavOpen((open) => !open)}
      >
        {mobileNavOpen ? (
          <X size={18} aria-hidden="true" />
        ) : (
          <Menu size={18} aria-hidden="true" />
        )}
      </button>

      <div
        className="admin-layout__sidebar"
        onClick={(event) => {
          const target = event.target as HTMLElement;
          if (target.closest("a")) setMobileNavOpen(false);
        }}
      >
        <GenericSidebar
          navItems={navItems}
          workspaceLabel={workspaceLabel}
          onSignOut={() => void logout()}
          resizable
        />
      </div>

      <button
        type="button"
        className="admin-layout__scrim"
        aria-label="Close navigation"
        tabIndex={mobileNavOpen ? 0 : -1}
        onClick={() => setMobileNavOpen(false)}
      />

      <div className="workspace-header-toolbar student-workspace-toolbar">
        <WorkspaceActions />
      </div>

      <div className="admin-main">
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
