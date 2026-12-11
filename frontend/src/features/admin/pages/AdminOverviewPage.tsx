import { Link } from "react-router-dom";

import SidebarIcon from "../../../shared/components/Sidebar/SidebarIcon";
import AdminPageHeader from "../components/AdminPageHeader";
import Notice from "../components/Notice";
import { adminPages } from "../config/AdminSidebar";
import useModeratorRequests from "../hooks/useModeratorRequests";

import "./admin-pages.css";

function AdminOverviewPage() {
  const {
    requests,
    isLoading,
    error,
    refetch,
  } = useModeratorRequests("all", {
    includeAccountStates: false,
  });

  const pendingCount = requests.filter(
    (request) => request.status === "pending"
  ).length;
  const approvedCount = requests.filter(
    (request) => request.status === "approved"
  ).length;
  const rejectedCount = requests.filter(
    (request) => request.status === "rejected"
  ).length;

  const sections = adminPages.filter(
    (page) => page.path !== "/admin/overview"
  );

  return (
    <section className="admin-page">
      <AdminPageHeader
        title={
          <>
            IRL admin <em>dashboard</em>
          </>
        }
        description="Start with the account directory, the moderator queue, or any of the platform management sections below."
      />

      <div className="admin-overview__stats" aria-label="Moderator statistics">
        <div className="admin-stat">
          <span className="admin-stat__label">Pending applications</span>
          <strong className="admin-stat__value">
            {isLoading ? "—" : pendingCount}
          </strong>
          <Link to="/admin/staff" className="admin-stat__link">
            Review queue
          </Link>
        </div>

        <div className="admin-stat">
          <span className="admin-stat__label">Approved moderators</span>
          <strong className="admin-stat__value">
            {isLoading ? "—" : approvedCount}
          </strong>
          <p className="admin-stat__note">
            Verified applicants with an approved request.
          </p>
        </div>

        <div className="admin-stat">
          <span className="admin-stat__label">Rejected applications</span>
          <strong className="admin-stat__value">
            {isLoading ? "—" : rejectedCount}
          </strong>
          <p className="admin-stat__note">
            Applications that were closed without approval.
          </p>
        </div>
      </div>

      {error && (
        <Notice tone="error" title="Moderator statistics are unavailable">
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

      <div className="admin-overview__heading">
        <h2>Management sections</h2>
        <p>
          Account and staff management are available now. Catalog sections are
          read-only where the backend supports them, and reporting or
          gamification sections show their backend dependencies explicitly.
        </p>
      </div>

      <div className="admin-overview__links">
        {sections.map((page) => (
          <Link key={page.path} to={page.path} className="admin-link-card">
            <span className="admin-link-card__icon" aria-hidden="true">
              <SidebarIcon name={page.icon} />
            </span>
            <span className="admin-link-card__copy">
              <strong>{page.title}</strong>
              <span>{page.description}</span>
            </span>
            <span className="admin-link-card__arrow" aria-hidden="true">
              →
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export default AdminOverviewPage;
