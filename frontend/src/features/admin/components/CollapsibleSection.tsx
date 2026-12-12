import { useId, useState, type ReactNode } from "react";

import "./admin-ui.css";

interface CollapsibleSectionProps {
  /** Visible label; always rendered so the section can be discovered. */
  title: string;
  children: ReactNode;
  /** Expanded on first render when true. Defaults to collapsed. */
  defaultOpen?: boolean;
  /**
   * `section` matches the bordered blocks used inside detail modals.
   * `compact` fits inside notices.
   */
  variant?: "section" | "compact";
  className?: string;
}

/**
 * Accessible disclosure block shared by the admin and moderator workspaces.
 * Uses a real button so it is keyboard operable and announces the panel state.
 */
function CollapsibleSection({
  title,
  children,
  defaultOpen = false,
  variant = "section",
  className,
}: CollapsibleSectionProps) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();
  const buttonId = useId();

  return (
    <div
      className={[
        "admin-collapsible",
        `admin-collapsible--${variant}`,
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <button
        type="button"
        id={buttonId}
        className="admin-collapsible__trigger"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="admin-collapsible__title">{title}</span>
        <span className="admin-collapsible__chevron" aria-hidden="true" />
      </button>

      <div
        id={panelId}
        role="region"
        aria-labelledby={buttonId}
        className="admin-collapsible__panel"
        hidden={!open}
      >
        {children}
      </div>
    </div>
  );
}

export default CollapsibleSection;
