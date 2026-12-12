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
  } = useModeratorRequests("all");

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
            Admin <em>dashboard</em>
          </>
        }
      />

      <div className="admin-overview__stats" aria-label="Moderator statistics">
        <div className="admin-stat admin-stat--warning">
          <div className="admin-stat__top">
            <span className="admin-stat__label">Pending applications</span>
            <span className="admin-stat__icon" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" />
              </svg>
            </span>
          </div>
          <strong className="admin-stat__value">
            {isLoading ? "—" : pendingCount}
          </strong>
          <div className="admin-stat__footer">
            <Link to="/admin/staff" className="admin-stat__link">
              Review queue →
            </Link>
          </div>
        </div>

        <div className="admin-stat admin-stat--success">
          <div className="admin-stat__top">
            <span className="admin-stat__label">Approved moderators</span>
            <span className="admin-stat__icon" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 6 9 17l-5-5" />
              </svg>
            </span>
          </div>
          <strong className="admin-stat__value">
            {isLoading ? "—" : approvedCount}
          </strong>
        </div>

        <div className="admin-stat admin-stat--danger">
          <div className="admin-stat__top">
            <span className="admin-stat__label">Rejected applications</span>
            <span className="admin-stat__icon" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="9" />
                <path d="m15 9-6 6M9 9l6 6" />
              </svg>
            </span>
          </div>
          <strong className="admin-stat__value">
            {isLoading ? "—" : rejectedCount}
          </strong>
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
      </div>

      <div className="admin-overview__links">
        {sections.map((page) => (
          <Link key={page.path} to={page.path} className="admin-link-card">
            <span className="admin-link-card__icon" aria-hidden="true">
              <SidebarIcon name={page.icon} />
            </span>
            <span className="admin-link-card__copy">
              <strong>{page.title}</strong>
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
