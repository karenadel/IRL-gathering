import { Link } from "react-router-dom";

import SidebarIcon from "../../../shared/components/Sidebar/SidebarIcon";
import AdminPageHeader from "../../admin/components/AdminPageHeader";
import Notice from "../../admin/components/Notice";
import { StatusBadge } from "../../admin/components/StatusBadge";
import { moderatorPages } from "../config/ModeratorSidebar";

import "../../admin/pages/admin-pages.css";

function availabilityFor(path: string) {
  if (path === "/moderator/reports") {
    return { tone: "warning" as const, label: "Partial" };
  }

  return { tone: "danger" as const, label: "Backend required" };
}

function ModeratorOverviewPage() {
  const sections = moderatorPages.filter(
    (page) => page.path !== "/moderator/overview"
  );

  return (
    <section className="admin-page">
      <AdminPageHeader
        title={
          <>
            Moderator <em>dashboard</em>
          </>
        }
      />

      <Notice tone="warning" title="Limited backend support">
        <p>
          Account sanctions use the live moderation API. Venue, announcement,
          outing, and report actions remain read-only until their backend
          endpoints are exposed.
        </p>
      </Notice>

      <div className="admin-overview__heading">
        <h2>Moderation sections</h2>
      </div>

      <div className="admin-overview__links">
        {sections.map((page) => {
          const availability = availabilityFor(page.path);

          return (
            <Link
              key={page.path}
              to={page.path}
              className="admin-link-card"
            >
              <span className="admin-link-card__icon" aria-hidden="true">
                <SidebarIcon name={page.icon} />
              </span>
              <span className="admin-link-card__copy">
                <strong>{page.title}</strong>
                <div>
                  <StatusBadge tone={availability.tone}>
                    {availability.label}
                  </StatusBadge>
                </div>
              </span>
              <span className="admin-link-card__arrow" aria-hidden="true">
                →
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

export default ModeratorOverviewPage;
