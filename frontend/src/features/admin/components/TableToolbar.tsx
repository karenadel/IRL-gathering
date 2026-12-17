import type { ReactNode } from "react";

import "./admin-ui.css";

interface TableToolbarProps {
  children: ReactNode;
  caption?: string;
  action?: ReactNode;
  className?: string;
}

/** Shared filter/search toolbar card used above workspace tables. */
function TableToolbar({
  children,
  caption,
  action,
  className,
}: TableToolbarProps) {
  return (
    <div className={["ws-toolbar", className].filter(Boolean).join(" ")}>
      {(caption || action) && (
        <div className="ws-toolbar__head">
          {caption && <span className="ws-toolbar__caption">{caption}</span>}
          {action && <div className="ws-toolbar__action">{action}</div>}
        </div>
      )}
      <div className="ws-toolbar__fields">{children}</div>
    </div>
  );
}

export default TableToolbar;
