import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export type StatTone = "hero" | "plain" | "success" | "lavender" | "amber";

interface StatCardProps {
  label: string;
  value: ReactNode;
  note?: ReactNode;
  icon?: LucideIcon;
  tone?: StatTone;
  /** Decorative values derived from real counts, never invented metrics. */
  sparkline?: number[];
  badge?: ReactNode;
  className?: string;
}

function sparklinePoints(values: number[]): string {
  if (values.length === 0) return "";
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const span = Math.max(max - min, 1);
  const step = 100 / Math.max(values.length - 1, 1);

  return values
    .map((value, index) => {
      const x = index * step;
      const y = 30 - ((value - min) / span) * 26;
      return `${x},${y}`;
    })
    .join(" ");
}

function StatCard({
  label,
  value,
  note,
  icon: Icon,
  tone = "plain",
  sparkline,
  badge,
  className,
}: StatCardProps) {
  return (
    <article
      className={[
        "org-stat-card",
        `org-stat-card--${tone}`,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="org-stat-card__top">
        <span className="org-stat-card__label">{label}</span>
        {Icon && (
          <span className="org-stat-card__icon" aria-hidden="true">
            <Icon size={18} strokeWidth={1.9} />
          </span>
        )}
      </div>

      <div className="org-stat-card__value-row">
        <strong className="org-stat-card__value">{value}</strong>
        {badge && <span className="org-stat-card__badge">{badge}</span>}
      </div>

      {sparkline && sparkline.length > 1 && (
        <svg
          className="org-stat-card__sparkline"
          viewBox="0 0 100 32"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <polyline
            points={sparklinePoints(sparkline)}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}

      {note && <p className="org-stat-card__note">{note}</p>}
    </article>
  );
}

export default StatCard;
