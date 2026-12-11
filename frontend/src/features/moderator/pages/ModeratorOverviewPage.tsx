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
        eyebrow="Moderator workspace"
        title={
          <>
            IRL moderator <em>dashboard</em>
          </>
        }
        description="Review venues, announcements, outings and reports. Only account sanctions are backed by a moderator API today; the other sections explain exactly what the backend still needs."
      />

      <Notice tone="warning" title="Limited backend support">
        <p>
          Venue inspection, announcement removal, outing removal and report
          decisions do not have backend endpoints yet. Those sections stay
          visible but read-only so nobody mistakes a missing API for an empty
          queue. The account sanctions workspace uses the real moderation API.
        </p>
      </Notice>

      <div className="admin-overview__heading">
        <h2>Moderation sections</h2>
        <p>
          The layout, navigation and components mirror the admin workspace. Each
          section states whether its data and actions are available.
        </p>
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
                <span>{page.description}</span>
              </span>
              <StatusBadge tone={availability.tone}>
                {availability.label}
              </StatusBadge>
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
