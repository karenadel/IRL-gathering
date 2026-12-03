import "./admin-ui.css";

export interface AdminTab {
  id: string;
  label: string;
  count?: number;
}

interface AdminTabsProps {
  tabs: AdminTab[];
  active: string;
  onChange: (id: string) => void;
  label?: string;
}

function AdminTabs({
  tabs,
  active,
  onChange,
  label = "Staff categories",
}: AdminTabsProps) {
  return (
    <div className="admin-tabs" role="tablist" aria-label={label}>
      {tabs.map((tab) => {
        const isActive = tab.id === active;

        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            className={`admin-tab ${isActive ? "admin-tab--active" : ""}`}
            onClick={() => onChange(tab.id)}
          >
            <span>{tab.label}</span>
            {typeof tab.count === "number" && (
              <span className="admin-tab__count">{tab.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export default AdminTabs;
