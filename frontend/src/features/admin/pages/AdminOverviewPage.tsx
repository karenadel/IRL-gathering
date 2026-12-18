import { Link } from "react-router-dom";
import {
  CheckCircle2,
  Clock3,
  XCircle,
} from "lucide-react";
import SidebarIcon from "../../../shared/components/Sidebar/SidebarIcon";
import { useAuth } from "../../auth/hooks/useAuth";
import AdminPageHeader from "../components/AdminPageHeader";
import Notice from "../components/Notice";
import { Skeleton } from "../../../shared/components/Skeleton";
import { getInitials } from "../../../shared/utils/initials";
import { adminPages } from "../config/AdminSidebar";
import useModeratorRequests from "../hooks/useModeratorRequests";
import "./admin-pages.css";

function AdminOverviewPage() {
  const { user } = useAuth();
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
    <section className="admin-page workspace-page">
      <AdminPageHeader
        title={
          <>
            Admin <em>dashboard</em>
          </>
        }
      />

      <section className="ws-hero" aria-label="Welcome back">
        <div className="ws-hero__intro">
          <span className="ws-hero__avatar" aria-hidden="true">
            {user?.profilePhotoUrl ? (
              <img src={user.profilePhotoUrl} alt="" />
            ) : (
              getInitials(user?.fullName ?? "Admin", "AD")
            )}
          </span>
          <div>
            <h2 className="ws-hero__title">
              Welcome back, <em>{user?.fullName?.split(" ")[0] ?? "Admin"}</em>
            </h2>
            <p className="ws-hero__meta">
              <span className="ws-hero__role">Administrator</span>
            </p>
          </div>
        </div>

      </section>

      <div className="admin-overview__stats" aria-label="Moderator statistics">
        <article className="ws-kpi ws-kpi--amber">
          <div className="ws-kpi__top">
            <span className="ws-kpi__label">Pending applications</span>
            <span className="ws-kpi__icon" aria-hidden="true">
              <Clock3 size={19} />
            </span>
          </div>
          <strong className="ws-kpi__value">
            {isLoading ? <Skeleton width={52} height={30} radius={8} /> : pendingCount}
          </strong>
          <div className="ws-kpi__footer">
            <span className="ws-kpi__pill ws-kpi__pill--amber">
              Awaiting review
            </span>
            <Link to="/admin/staff" className="ws-kpi__link">
              Review queue →
            </Link>
          </div>
        </article>

        <article className="ws-kpi ws-kpi--green">
          <div className="ws-kpi__top">
            <span className="ws-kpi__label">Approved moderators</span>
            <span className="ws-kpi__icon" aria-hidden="true">
              <CheckCircle2 size={19} />
            </span>
          </div>
          <strong className="ws-kpi__value">
            {isLoading ? <Skeleton width={52} height={30} radius={8} /> : approvedCount}
          </strong>
          <div className="ws-kpi__footer">
            <span className="ws-kpi__pill ws-kpi__pill--green">
              Approved staff
            </span>
            <Link to="/admin/staff" className="ws-kpi__link">
              View staff →
            </Link>
          </div>
        </article>

        <article className="ws-kpi ws-kpi--rose">
          <div className="ws-kpi__top">
            <span className="ws-kpi__label">Rejected applications</span>
            <span className="ws-kpi__icon" aria-hidden="true">
              <XCircle size={19} />
            </span>
          </div>
          <strong className="ws-kpi__value">
            {isLoading ? <Skeleton width={52} height={30} radius={8} /> : rejectedCount}
          </strong>
          <div className="ws-kpi__footer">
            <span className="ws-kpi__pill ws-kpi__pill--rose">
              Not approved
            </span>
            <Link to="/admin/staff" className="ws-kpi__link">
              Review history →
            </Link>
          </div>
        </article>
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
        <div>
          <h2>Management sections</h2>
        </div>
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
