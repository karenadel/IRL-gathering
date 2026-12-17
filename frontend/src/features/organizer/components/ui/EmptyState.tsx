import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: ReactNode;
  action?: ReactNode;
  className?: string;
}

function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div className={["org-empty-state", className].filter(Boolean).join(" ")}>
      <div className="org-empty-state__art" aria-hidden="true">
        <span className="org-empty-state__ring org-empty-state__ring--one" />
        <span className="org-empty-state__ring org-empty-state__ring--two" />
        <span className="org-empty-state__icon">
          <Icon size={30} strokeWidth={1.7} />
        </span>
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action && <div className="org-empty-state__action">{action}</div>}
    </div>
  );
}

export default EmptyState;
