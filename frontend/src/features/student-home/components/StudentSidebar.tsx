import { useRef } from "react";
import { useNavigate } from "react-router-dom";

import GenericSidebar from "../../../shared/components/Sidebar/GenericSidebar";
import type { NavItem } from "../../../shared/components/Sidebar/sidebar.types";
import WorkspaceActions from "../../notifications/WorkspaceActions";
import { useAuth } from "../../auth/hooks/useAuth";

const studentNavItems: NavItem[] = [
  { label: "Home", path: "/student/home", icon: "home", end: true },
  { label: "Discover", path: "/student/discover", icon: "discover" },
  { label: "My Outings", path: "/student/outings", icon: "outings", end: true },
  { label: "My Carpools", path: "/student/carpools", icon: "carpool" },
  { label: "Saved", path: "/student/saved", icon: "saved" },
  { label: "Memories", path: "/student/memories", icon: "community" },
  { label: "Announcements", path: "/student/announcements", icon: "announcements" },
  { label: "Quests", path: "/student/quests", icon: "quests" },
];

function StudentSidebar() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const signingOutRef = useRef(false);

  const handleSignOut = async () => {
    if (signingOutRef.current) return;
    signingOutRef.current = true;
    try {
      await logout();
      navigate("/login", { replace: true, state: null });
    } finally {
      signingOutRef.current = false;
    }
  };

  return (
    <>
    <GenericSidebar
      navItems={studentNavItems}
      workspaceLabel="STUDENT WORKSPACE"
      onSignOut={() => void handleSignOut()}
      resizable
      tone="full"
    />
    <div className="student-workspace-toolbar"><WorkspaceActions /></div>
    </>
  );
}

export default StudentSidebar;
