
import GenericSidebar from "../../../shared/components/Sidebar/GenericSidebar";
import type { NavItem } from "../../../shared/components/Sidebar/sidebar.types";
import { useAuth } from "../../auth/hooks/useAuth";

const studentNavItems: NavItem[] = [
  { label: "Home", path: "/student/home", icon: "home", end: true },
  { label: "Discover", path: "/student/discover", icon: "discover" },
  { label: "My Outings", path: "/student/outings", icon: "outings", end: true },
  { label: "My Carpools", path: "/student/carpools", icon: "carpool" },
  { label: "Saved", path: "/student/saved", icon: "saved" },
  { label: "Community", path: "/student/community", icon: "community" },
  { label: "Announcements", path: "/student/announcements", icon: "announcements" },
  { label: "Quests", path: "/student/quests", icon: "quests" },
  { label: "Profile", path: "/profile", icon: "profile" },
];

function StudentSidebar() {
  const { logout } = useAuth();

  return (
    <GenericSidebar
      navItems={studentNavItems}
      workspaceLabel="STUDENT WORKSPACE"
      onSignOut={() => void logout()}
      resizable
    />
  );
}

export default StudentSidebar;
