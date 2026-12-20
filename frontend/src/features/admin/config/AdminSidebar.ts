import type {
  IconName,
  NavItem,
  SidebarWorldId,
  SidebarWorldVariant,
} from "../../../shared/components/Sidebar/sidebar.types";

export interface AdminPageConfig {
  path: string;
  title: string;
  navLabel: string;
  description: string;
  icon: IconName;
  world?: SidebarWorldId;
  worldVariant?: SidebarWorldVariant;
}

export const adminPages: AdminPageConfig[] = [
  {
    path: "/admin/overview",
    title: "IRL Admin Dashboard",
    navLabel: "Overview",
    description:
      "A single home for account, staff, moderation and platform management.",
    icon: "dashboard",
  },
  {
    path: "/admin/accounts",
    title: "Account Management",
    navLabel: "Account Management",
    description:
      "Find student, organizer and moderator accounts, review their history and manage active sanctions.",
    icon: "users",
    worldVariant: "directory",
  },
  {
    path: "/admin/staff",
    title: "Staff Management",
    navLabel: "Staff Management",
    description:
      "Review moderator applications and manage the staff who keep IRL running.",
    icon: "staff",
  },
  {
    path: "/admin/reports",
    title: "Reports & Moderation",
    navLabel: "Reports & Moderation",
    description:
      "Review user reports, moderation decisions and escalated content.",
    icon: "reports",
  },
  {
    path: "/admin/announcements",
    title: "Announcement Moderation",
    navLabel: "Announcement Review",
    description:
      "Inspect announcements, their lifecycle and reported content.",
    icon: "announcements",
    worldVariant: "review",
  },
  {
    path: "/admin/outings",
    title: "Outing Moderation",
    navLabel: "Outing Moderation",
    description:
      "Review outings and remove or restore content that breaks community rules.",
    icon: "outings",
    worldVariant: "moderation",
  },
  {
    path: "/admin/interests",
    title: "Interest Management",
    navLabel: "Interest Management",
    description:
      "Maintain the interest catalog used by students and outings.",
    icon: "discover",
    world: "interest-garden",
  },
  {
    path: "/admin/venues",
    title: "Venue Management",
    navLabel: "Venue Management",
    description:
      "Manage the venue catalog used across the platform.",
    icon: "organization",
    worldVariant: "catalog",
  },
  {
    path: "/admin/quests",
    title: "Quests & Badges",
    navLabel: "Quests & Badges",
    description:
      "Create and manage quests, badges and reward milestones.",
    icon: "quests",
  },
  {
    path: "/admin/statistics",
    title: "Reports & Statistics",
    navLabel: "Reports & Statistics",
    description:
      "Platform-level reporting and usage statistics.",
    icon: "statistics",
  },
];

export const adminNavItems: NavItem[] = adminPages.map((page) => ({
  label: page.navLabel,
  path: page.path,
  icon: page.icon,
  world: page.world,
  worldVariant: page.worldVariant,
  // Keep "Quests & Badges" active on the nested badge route.
  end: page.path !== "/admin/quests",
}));

export const adminWorkspaceLabel = "Admin Workspace";

const FALLBACK_PAGE: AdminPageConfig = {
  path: "/admin/overview",
  title: "Admin Dashboard",
  navLabel: "Overview",
  description: "",
  icon: "dashboard",
};

export function getAdminPageMeta(pathname: string): AdminPageConfig {
  // Dev preview routes reuse this layout under /preview/admin/*.
  const normalizedPath =
    pathname
      .replace(/^\/preview(?=\/admin(?:\/|$))/, "")
      .replace(/\/+$/, "") || "/admin";

  const exactMatch = adminPages.find((page) => page.path === normalizedPath);
  if (exactMatch) return exactMatch;

  const prefixMatch = adminPages
    .filter((page) => normalizedPath.startsWith(`${page.path}/`))
    .sort((a, b) => b.path.length - a.path.length)[0];

  return prefixMatch ?? FALLBACK_PAGE;
}
