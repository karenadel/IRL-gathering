import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

interface SectionCardProps {
  title?: ReactNode;
  description?: ReactNode;
  icon?: LucideIcon;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  id?: string;
  ariaLabelledBy?: string;
}

function SectionCard({
  title,
  description,
  icon: Icon,
  actions,
  children,
  className,
  id,
  ariaLabelledBy,
}: SectionCardProps) {
  const hasHeader = Boolean(title || description || actions || Icon);

  return (
    <section
      id={id}
      aria-labelledby={ariaLabelledBy}
      className={["org-section-card", className].filter(Boolean).join(" ")}
    >
      {hasHeader && (
        <header className="org-section-card__head">
          <div className="org-section-card__heading">
            {Icon && (
              <span className="org-section-card__icon" aria-hidden="true">
                <Icon size={18} strokeWidth={1.9} />
              </span>
            )}
            <div>
              {title && <h2>{title}</h2>}
              {description && <p>{description}</p>}
            </div>
          </div>
          {actions && <div className="org-section-card__actions">{actions}</div>}
        </header>
      )}
      <div className="org-section-card__body">{children}</div>
    </section>
  );
}

export default SectionCard;
