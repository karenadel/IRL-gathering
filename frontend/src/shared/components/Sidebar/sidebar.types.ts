export type IconName =
  | "home"
  | "discover"
  | "outings"
  | "saved"
  | "community"
  | "announcements"
  | "quests"
  | "profile"
  | "add"
  | "organization"
  | "dashboard"
  | "users"
  | "staff"
  | "reports"
  | "statistics"
  | "carpool";

export type SidebarWorldId = IconName | "interest-garden";

export type SidebarTone = "full" | "quiet";

export type SidebarWorldVariant =
  | "default"
  | "review"
  | "moderation"
  | "catalog"
  | "directory"
  | "sanctions";

export interface NavItem {
  label: string;
  path: string;
  icon: IconName;
  world?: SidebarWorldId;
  worldVariant?: SidebarWorldVariant;
  end?: boolean;
}

export interface SidebarProps {
  navItems: NavItem[];
  workspaceLabel: string;
  onSignOut: () => void;
  resizable?: boolean;
  tone?: SidebarTone;
}
