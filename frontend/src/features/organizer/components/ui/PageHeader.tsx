import type { ReactNode } from "react";

interface PageHeaderProps {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <header className={["org-page-header", className].filter(Boolean).join(" ")}>
      <div className="org-page-header__copy">
        {eyebrow && <span className="org-eyebrow">{eyebrow}</span>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="org-page-header__actions">{actions}</div>}
    </header>
  );
}

export default PageHeader;
