export type ProfileIconName =
  | "person"
  | "sparkles"
  | "shield"
  | "settings"
  | "building"
  | "compass"
  | "lock"
  | "mail"
  | "logout"
  | "arrow"
  | "camera"
  | "heart";

interface ProfileIconProps {
  name: ProfileIconName;
  size?: number;
}

function ProfileIcon({ name, size = 18 }: ProfileIconProps) {
  const commonProps = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };

  switch (name) {
    case "person":
      return (
        <svg {...commonProps}>
          <circle cx="12" cy="8" r="4" />
          <path d="M4.5 21c0-4.1 3.4-7.5 7.5-7.5s7.5 3.4 7.5 7.5" />
        </svg>
      );

    case "sparkles":
      return (
        <svg {...commonProps}>
          <path d="M12 3l1.6 4.8L18.5 9.5l-4.9 1.7L12 16l-1.6-4.8L5.5 9.5l4.9-1.7z" />
          <path d="M18.5 15.5l.8 2.3 2.2.8-2.2.8-.8 2.3-.8-2.3-2.2-.8 2.2-.8z" />
        </svg>
      );

    case "shield":
      return (
        <svg {...commonProps}>
          <path d="M12 3l7 2.7v5.6c0 4.6-3 8.1-7 9.7-4-1.6-7-5.1-7-9.7V5.7z" />
          <path d="m9 12 2.2 2.2L15.5 10" />
        </svg>
      );

    case "settings":
      return (
        <svg {...commonProps}>
          <circle cx="12" cy="12" r="3.1" />
          <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.56V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 8.9 19.3a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.7 15a1.7 1.7 0 0 0-1.56-1.03H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.7 8.9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.7h.09A1.7 1.7 0 0 0 10.12 3H10.1a2 2 0 1 1 4 0v.09A1.7 1.7 0 0 0 15.1 4.7a1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.3 9v.09a1.7 1.7 0 0 0 1.56 1.03H21a2 2 0 1 1 0 4h-.09A1.7 1.7 0 0 0 19.4 15z" />
        </svg>
      );

    case "building":
      return (
        <svg {...commonProps}>
          <path d="M3.5 20h17" />
          <path d="M5.5 20V5.5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1V20" />
          <path d="M15.5 9.5h3a1 1 0 0 1 1 1V20" />
          <path d="M8.5 8h4M8.5 11.5h4M8.5 15h4" />
        </svg>
      );

    case "compass":
      return (
        <svg {...commonProps}>
          <circle cx="12" cy="12" r="9" />
          <path d="m15.5 8.5-2.4 4.6-4.6 2.4 2.4-4.6z" />
        </svg>
      );

    case "lock":
      return (
        <svg {...commonProps}>
          <rect x="4.5" y="10.5" width="15" height="10" rx="2.2" />
          <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
        </svg>
      );

    case "mail":
      return (
        <svg {...commonProps}>
          <rect x="3.5" y="5" width="17" height="14" rx="2.2" />
          <path d="m4 6.5 8 6 8-6" />
        </svg>
      );

    case "logout":
      return (
        <svg {...commonProps}>
          <path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4" />
          <path d="M15 8l4 4-4 4" />
          <path d="M19 12H9" />
        </svg>
      );

    case "arrow":
      return (
        <svg {...commonProps}>
          <path d="M19 12H5" />
          <path d="m11 6-6 6 6 6" />
        </svg>
      );

    case "camera":
      return (
        <svg {...commonProps}>
          <path d="M4 8.5h3l1.4-2h7.2l1.4 2h3a1.5 1.5 0 0 1 1.5 1.5v6A1.5 1.5 0 0 1 20 20H4a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 4 8.5z" />
          <circle cx="12" cy="14" r="3.1" />
        </svg>
      );

    case "heart":
      return (
        <svg {...commonProps}>
          <path d="M12 20s-7.5-4.2-7.5-9.3A4.2 4.2 0 0 1 12 7.6a4.2 4.2 0 0 1 7.5 3.1C19.5 15.8 12 20 12 20z" />
        </svg>
      );

    default:
      return null;
  }
}

export default ProfileIcon;
