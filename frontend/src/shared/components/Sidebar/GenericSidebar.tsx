
import { useState } from "react";
import { NavLink } from "react-router-dom";
import Logo from "../Logo";
import SidebarIcon from "./SidebarIcon";
import type { SidebarProps } from "./sidebar.types";
import "./sidebar.css";

function GenericSidebar({
  navItems,
  workspaceLabel,
  onSignOut,
}: SidebarProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);

  return (
    <aside
      className={`student-sidebar ${
        isCollapsed ? "student-sidebar--collapsed" : ""
      }`}
    >
      {/* HEADER */}
      <div className="sidebar-header">
        <div className="sidebar-brand">
          <Logo className="sidebar-logo" />

          {!isCollapsed && (
            <span className="sidebar-brand-tagline">
              IN REAL LIFE
            </span>
          )}
        </div>
      </div>

      {/* WORKSPACE LABEL */}
      {!isCollapsed && (
        <div className="sidebar-workspace-label">
          <span className="workspace-icon">✿</span>
          {workspaceLabel}
        </div>
      )}

      {/* NAVIGATION */}
      <nav className="sidebar-nav">
        {navItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.end ?? false}
            className={({ isActive }) =>
              `sidebar-nav-link ${isActive ? "active" : ""}`
            }
            title={isCollapsed ? item.label : undefined}
          >
            <span className="sidebar-nav-icon">
              <SidebarIcon name={item.icon} />
            </span>

            {!isCollapsed && (
              <span className="sidebar-nav-label">
                {item.label}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      {/* FOOTER */}
      <div className="sidebar-footer">
        <div className="sidebar-footer-divider" />

        {/* COLLAPSE BUTTON */}
        <button
          className="sidebar-bottom-button"
          type="button"
          onClick={() => setIsCollapsed((prev) => !prev)}
          title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!isCollapsed}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.7}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {isCollapsed ? (
              <>
                <path d="m9 18 6-6-6-6" />
                <path d="M4 4v16" />
              </>
            ) : (
              <>
                <path d="m15 18-6-6 6-6" />
                <path d="M4 4v16" />
              </>
            )}
          </svg>

          {!isCollapsed && <span>Collapse sidebar</span>}
        </button>

        {/* SIGN OUT */}
        <button
          className="sidebar-bottom-button sidebar-signout"
          type="button"
          title="Sign out"
          aria-label="Sign out"
          onClick={onSignOut}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.7}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M10 17l5-5-5-5" />
            <path d="M15 12H3" />
            <path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" />
          </svg>

          {!isCollapsed && <span>Sign out</span>}
        </button>
      </div>
    </aside>
  );
}

export default GenericSidebar;
