import type { NavItem } from "../../../shared/components/Sidebar/sidebar.types";
import type { AdminPageConfig } from "../../admin/config/AdminSidebar";

export const moderatorPages: AdminPageConfig[] = [
  {
    path: "/moderator/overview",
    title: "IRL Moderator Dashboard",
    navLabel: "Overview",
    description:
      "A single home for venue, announcement, outing and report moderation.",
    icon: "dashboard",
  },
  {
    path: "/moderator/venues",
    title: "Venue Management",
    navLabel: "Venue Management",
    description:
      "Inspect venue records and moderate reported venue content when supported.",
    icon: "organization",
    worldVariant: "moderation",
  },
  {
    path: "/moderator/announcements",
    title: "Announcement Review",
    navLabel: "Announcement Review",
    description:
      "Review announcements, their lifecycle and any reported content.",
    icon: "announcements",
    worldVariant: "review",
  },
  {
    path: "/moderator/outings",
    title: "Outing Moderation",
    navLabel: "Outing Moderation",
    description:
      "Monitor outings and act on content that breaks the community rules.",
    icon: "outings",
    worldVariant: "moderation",
  },
  {
    path: "/moderator/reports",
    title: "Reports & Moderation",
    navLabel: "Reports & Moderation",
    description:
      "Review reports for accounts, outings and announcements, and follow the sanction history.",
    icon: "reports",
  },
  {
    path: "/moderator/sanctions",
    title: "Account Sanctions",
    navLabel: "Account Sanctions",
    description:
      "Search the account directory and issue a standalone sanction.",
    icon: "users",
    worldVariant: "sanctions",
  },
];

export const moderatorNavItems: NavItem[] = moderatorPages.map((page) => ({
  label: page.navLabel,
  path: page.path,
  icon: page.icon,
  world: page.world,
  worldVariant: page.worldVariant,
}));

export const moderatorWorkspaceLabel = "Moderator Workspace";

const FALLBACK_PAGE: AdminPageConfig = {
  path: "/moderator/overview",
  title: "Moderator Dashboard",
  navLabel: "Overview",
  description: "",
  icon: "dashboard",
};

export function getModeratorPageMeta(pathname: string): AdminPageConfig {
  // Dev preview routes reuse this layout under /preview/moderator/*.
  const normalizedPath =
    pathname
      .replace(/^\/preview(?=\/moderator(?:\/|$))/, "")
      .replace(/\/+$/, "") || "/moderator";

  const exactMatch = moderatorPages.find(
    (page) => page.path === normalizedPath
  );
  if (exactMatch) return exactMatch;

  const prefixMatch = moderatorPages
    .filter((page) => normalizedPath.startsWith(`${page.path}/`))
    .sort((a, b) => b.path.length - a.path.length)[0];

  return prefixMatch ?? FALLBACK_PAGE;
}
