
import type { IconName } from "./sidebar.types";

interface SidebarIconProps {
  name: IconName;
}

function SidebarIcon({ name }: SidebarIconProps) {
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
      case "add":
        return (
          <svg {...commonProps}>
            <path d="M12 5v14" />
            <path d="M5 12h14" />
          </svg>
        );

      case "organization":
        return (
          <svg {...commonProps}>
            <rect x="3" y="7" width="18" height="14" rx="2" />
            <path d="M8 7V4h8v3" />
            <path d="M3 12h18" />
            <path d="M10 12v2h4v-2" />
          </svg>
        );
  }
}

export default SidebarIcon;
