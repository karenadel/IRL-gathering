import type {
  IconName,
  NavItem,
} from "../../../shared/components/Sidebar/sidebar.types";

export interface OrganizerPageConfig {
  path: string;
  title: string;
  description: string;
  icon: IconName;
  end?: boolean;
  showInNav?: boolean;
}

export interface OrganizerPageMeta {
  title: string;
  description: string;
}

export const organizerPages: OrganizerPageConfig[] = [
  {
    path: "/organizer/announcements",
    title: "My Announcements",
    description: "Manage and monitor your organization's announcements.",
    icon: "announcements",
    end: true,
    showInNav: true,
  },
  {
    path: "/organizer/announcements/new",
    title: "Add Announcement",
    description: "Create a new announcement for your organization.",
    icon: "add",
    end: true,
    showInNav: true,
  },
  {
    path: "/organizer/organization",
    title: "Organization Profile",
    description:
      "Keep your organization's information up to date so students can learn more about you.",
    icon: "organization",
    end: true,
    showInNav: true,
  },
  {
    path: "/organizer/account",
    title: "Account Profile",
    description: "Manage your organizer account information.",
    icon: "profile",
    end: true,
    showInNav: false,
  },
];

export const organizerNavItems: NavItem[] = organizerPages
  .filter((page) => page.showInNav !== false)
  .map(({ path, title, icon, end }) => ({
    label: title,
    path,
    icon,
    end,
  }));

export const organizerWorkspaceLabel = "ORGANIZER WORKSPACE";

const FALLBACK_PAGE: OrganizerPageMeta = {
  title: "Organizer Workspace",
  description: "",
};

const EDIT_ANNOUNCEMENT_META: OrganizerPageMeta = {
  title: "Edit Announcement",
  description: "Update your announcement details.",
};

const EDIT_ANNOUNCEMENT_PATH =
  /^\/organizer\/announcements\/[^/]+\/edit$/;

export function getOrganizerPageMeta(pathname: string): OrganizerPageMeta {
  // Dev preview routes reuse this layout under /preview/organizer/*.
  const normalizedPath =
    pathname
      .replace(/^\/preview(?=\/organizer(?:\/|$))/, "")
      .replace(/\/+$/, "") || "/";

  const exactMatch = organizerPages.find(
    (page) => page.path === normalizedPath
  );

  if (exactMatch) return exactMatch;

  if (EDIT_ANNOUNCEMENT_PATH.test(normalizedPath)) {
    return EDIT_ANNOUNCEMENT_META;
  }

  // Nested future routes inherit the closest configured page.
  const prefixMatch = organizerPages
    .filter((page) => normalizedPath.startsWith(`${page.path}/`))
    .sort((a, b) => b.path.length - a.path.length)[0];

  return prefixMatch ?? FALLBACK_PAGE;
}
