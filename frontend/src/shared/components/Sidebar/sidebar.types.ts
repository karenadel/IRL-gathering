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
  | "organization";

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