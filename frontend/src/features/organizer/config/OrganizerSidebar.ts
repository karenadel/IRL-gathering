import type { NavItem } from "../../../shared/components/Sidebar/sidebar.types";

export const organizerNavItems: NavItem[] = [
  {
    label: "My Announcements",
    path: "/organizer/announcements",
    icon: "announcements",
    end: true,
  },
  {
    label: "Add Announcement",
    path: "/organizer/announcements/new",
    icon: "add",
    end: true,
  },
  {
    label: "Organization Profile",
    path: "/organizer/organization",
    icon: "organization",
    end: true,
  },
];

export const organizerWorkspaceLabel = "ORGANIZER WORKSPACE";