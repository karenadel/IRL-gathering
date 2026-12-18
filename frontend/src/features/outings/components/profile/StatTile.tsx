import type { ReactNode } from "react";

interface StatTileProps {
  icon: ReactNode;
  value: string | number;
  label: string;
}

function StatTile({ icon, value, label }: StatTileProps) {
  return (
    <div className="sp-stat-tile">
      <span className="sp-stat-tile__icon" aria-hidden="true">
        {icon}
      </span>
      <div className="sp-stat-tile__copy">
        <span className="sp-stat-tile__value">{value}</span>
        <span className="sp-stat-tile__label">{label}</span>
      </div>
    </div>
  );
}

export default StatTile;
