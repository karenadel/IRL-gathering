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

export interface NavItem {
  label: string;
  path: string;
  icon: IconName;
  end?: boolean;
}


export interface SidebarProps {
  navItems: NavItem[];
  workspaceLabel: string;
  onSignOut: () => void;
  resizable?: boolean;
}