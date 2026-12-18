import type { ReactNode } from "react";
import "./workspace-footer.css";

interface WorkspaceFooterProps {
  tagline?: string;
  action?: ReactNode;
  className?: string;
}

function WorkspaceFooter({
  tagline = "In real life, together.",
  action,
  className = "",
}: WorkspaceFooterProps) {
  return (
    <footer
      className={["irl-workspace-footer", className].filter(Boolean).join(" ")}
    >
      <div className="irl-workspace-footer__brand">
        <span className="irl-workspace-footer__name">IRL◦Gathering</span>
      </div>

      <div className="irl-workspace-footer__meta">
        <em className="irl-workspace-footer__tagline">{tagline}</em>
        {action ? (
          <div className="irl-workspace-footer__action">{action}</div>
        ) : null}
      </div>
    </footer>
  );
}

export default WorkspaceFooter;
