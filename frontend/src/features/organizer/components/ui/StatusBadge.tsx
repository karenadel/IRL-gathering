import { Archive, Ban, CheckCircle2, FileText } from "lucide-react";

import type { AnnouncementLifecycleState } from "../../types/announcement.types";

const LIFECYCLE_LABELS: Record<AnnouncementLifecycleState, string> = {
  draft: "Draft",
  published: "Published",
  closed: "Closed",
  withdrawn: "Withdrawn",
};

const ICONS = {
  draft: FileText,
  published: CheckCircle2,
  closed: Archive,
  withdrawn: Ban,
} as const;

interface StatusBadgeProps {
  state: AnnouncementLifecycleState;
  size?: "sm" | "md";
  className?: string;
}

function StatusBadge({ state, size = "md", className }: StatusBadgeProps) {
  const Icon = ICONS[state];

  return (
    <span
      className={[
        "org-status-badge",
        `org-status-badge--${state}`,
        `org-status-badge--${size}`,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <Icon size={size === "sm" ? 11 : 13} strokeWidth={2.2} aria-hidden="true" />
      {LIFECYCLE_LABELS[state]}
    </span>
  );
}

export default StatusBadge;
