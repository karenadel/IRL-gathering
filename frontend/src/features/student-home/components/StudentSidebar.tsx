
import { useState } from "react";
import { NavLink } from "react-router-dom";
import Logo from "../../../shared/components/Logo";

type IconName =
  | "home"
  | "discover"
  | "outings"
  | "saved"
  | "community"
  | "announcements"
  | "quests"
  | "profile";

interface NavItem {
  label: string;
  path: string;
  icon: IconName;
}

const navItems: NavItem[] = [
  { label: "Home", path: "/student/home", icon: "home" },
  { label: "Discover", path: "/student/discover", icon: "discover" },
  { label: "My Outings", path: "/student/outings", icon: "outings" },
  { label: "Saved", path: "/student/saved", icon: "saved" },
  { label: "Community", path: "/student/community", icon: "community" },
  {
    label: "Announcements",
    path: "/student/announcements",
    icon: "announcements",
  },
  { label: "Quests", path: "/student/quests", icon: "quests" },
  { label: "Profile", path: "/student/profile", icon: "profile" },
];

function SidebarIcon({ name }: { name: IconName }) {
  const commonProps = {
    width: 18,
    height: 18,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  switch (name) {
    case "home":
      return (
        <svg {...commonProps}>
          <path d="M3 10.5 12 3l9 7.5" />
          <path d="M5.5 9.5V20h13V9.5" />
          <path d="M9 20v-6h6v6" />
        </svg>
      );

    case "discover":
      return (
        <svg {...commonProps}>
          <circle cx="12" cy="12" r="9" />
          <path d="m15.5 8.5-2.5 5-5 2.5 2.5-5z" />
        </svg>
      );

    case "outings":
      return (
        <svg {...commonProps}>
          <rect x="3.5" y="5" width="17" height="16" rx="2" />
          <path d="M8 3v4M16 3v4M3.5 9.5h17" />
        </svg>
      );

    case "saved":
      return (
        <svg {...commonProps}>
          <path d="M6 3.5h12v17l-6-4-6 4z" />
        </svg>
      );

    case "community":
      return (
        <svg {...commonProps}>
          <circle cx="9" cy="8" r="3" />
          <circle cx="17" cy="9" r="2.5" />
          <path d="M3.5 19c0-3 2.5-5 5.5-5s5.5 2 5.5 5" />
          <path d="M15 14c2.5 0 5 1.5 5 4" />
        </svg>
      );

    case "announcements":
      return (
        <svg {...commonProps}>
          <path d="M4 13V9a2 2 0 0 1 2-2h3l9-4v16l-9-4H6a2 2 0 0 1-2-2Z" />
          <path d="m9 15 2 6" />
          <path d="M20 8v6" />
        </svg>
      );

    case "quests":
      return (
        <svg {...commonProps}>
          <path d="M8 4h8v3a4 4 0 0 1-8 0z" />
          <path d="M8 6H5a2 2 0 0 0 2 4" />
          <path d="M16 6h3a2 2 0 0 1-2 4" />
          <path d="M12 11v5" />
          <path d="M8 20h8M10 16h4" />
        </svg>
      );

    case "profile":
      return (
        <svg {...commonProps}>
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21a8 8 0 0 1 16 0" />
        </svg>
      );
  }
}

function StudentSidebar() {
  const [isCollapsed, setIsCollapsed] = useState(false);

  return (
    <aside
      className={`student-sidebar ${
        isCollapsed ? "student-sidebar--collapsed" : ""
      }`}
    >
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

      {!isCollapsed && (
        <div className="sidebar-workspace-label">
          <span className="workspace-icon">✿</span>
          STUDENT WORKSPACE
        </div>
      )}

      <nav className="sidebar-nav">
        {navItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === "/student/home"}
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

      <div className="sidebar-footer">
        <div className="sidebar-footer-divider" />

        {/* COLLAPSE BUTTON */}
        <button
          className="sidebar-bottom-button"
          type="button"
          onClick={() => setIsCollapsed((prev) => !prev)}
          title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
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

        {/* SIGN OUT BUTTON */}
        <button
          className="sidebar-bottom-button sidebar-signout"
          type="button"
          title="Sign out"
          aria-label="Sign out"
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

export default StudentSidebar;
