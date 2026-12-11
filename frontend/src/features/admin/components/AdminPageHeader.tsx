import type { ReactNode } from "react";

import "./admin-ui.css";

interface AdminPageHeaderProps {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}

function AdminPageHeader({
  eyebrow,
  title,
  description,
  actions,
}: AdminPageHeaderProps) {
  return (
    <header className="admin-page-head">
      <div className="admin-page-head__copy">
        {eyebrow && (
          <span className="admin-page-head__eyebrow">{eyebrow}</span>
        )}
        <h1>{title}</h1>
        {description && (
          <div className="admin-page-head__description">{description}</div>
        )}
      </div>

      {actions && <div className="admin-page-head__actions">{actions}</div>}
    </header>
  );
}

export default AdminPageHeader;
