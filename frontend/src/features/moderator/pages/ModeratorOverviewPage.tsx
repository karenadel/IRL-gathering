import { Link } from "react-router-dom";

import SidebarIcon from "../../../shared/components/Sidebar/SidebarIcon";
import AdminPageHeader from "../../admin/components/AdminPageHeader";
import Notice from "../../admin/components/Notice";
import { StatusBadge } from "../../admin/components/StatusBadge";
import { moderatorPages } from "../config/ModeratorSidebar";
import useModeratorOverviewStats from "../hooks/useModeratorOverviewStats";

import "../../admin/pages/admin-pages.css";

function availabilityFor(path: string) {
  if (path === "/moderator/reports" || path === "/moderator/sanctions") {
    return { tone: "success" as const, label: "Live" };
  }

  return { tone: "warning" as const, label: "Contract" };
}

function ModeratorOverviewPage() {
  const { stats, isLoading, error, refetch } = useModeratorOverviewStats();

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

      <div
        className="admin-overview__stats"
        aria-label="Moderation statistics"
      >
        <div className="admin-stat">
          <div className="admin-stat__top">
            <span className="admin-stat__label">Accounts in directory</span>
            <span className="admin-stat__icon" aria-hidden="true">
              <SidebarIcon name="users" />
            </span>
          </div>
          <strong className="admin-stat__value">
            {isLoading || !stats ? "—" : stats.totalAccounts}
          </strong>
          <div className="admin-stat__footer">
            <Link
              to="/moderator/sanctions"
              className="admin-stat__link"
            >
              Review accounts →
            </Link>
          </div>
        </div>

        <div className="admin-stat admin-stat--danger">
          <div className="admin-stat__top">
            <span className="admin-stat__label">Restricted accounts</span>
            <span className="admin-stat__icon" aria-hidden="true">
              <SidebarIcon name="profile" />
            </span>
          </div>
          <strong className="admin-stat__value">
            {isLoading || !stats ? "—" : stats.restrictedAccounts}
          </strong>
          <p className="admin-stat__note">Suspended or banned accounts.</p>
        </div>

        <div className="admin-stat admin-stat--warning">
          <div className="admin-stat__top">
            <span className="admin-stat__label">Active sanctions</span>
            <span className="admin-stat__icon" aria-hidden="true">
              <SidebarIcon name="reports" />
            </span>
          </div>
          <strong className="admin-stat__value">
            {isLoading || !stats ? "—" : stats.activeSanctions}
          </strong>
          <div className="admin-stat__footer">
            <Link
              to="/moderator/reports?tab=history"
              className="admin-stat__link"
            >
              Review sanctions →
            </Link>
          </div>
        </div>
      </div>

      {error && (
        <Notice tone="error" title="Moderation statistics are unavailable">
          {error}{" "}
          <button
            type="button"
            className="admin-link-button"
            onClick={() => void refetch()}
          >
            Try again
          </button>
        </Notice>
      )}

      <Notice tone="warning" title="Endpoint rollout">
        <p>
          The moderation surfaces are built against the agreed backend contract.
          Reports and account sanctions use live endpoints; venue, announcement
          and outing moderation activate as those endpoints are deployed.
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
