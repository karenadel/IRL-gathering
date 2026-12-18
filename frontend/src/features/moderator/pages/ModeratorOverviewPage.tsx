import { Link } from "react-router-dom";
import { ShieldCheck, UserCheck, UsersRound } from "lucide-react";
import SidebarIcon from "../../../shared/components/Sidebar/SidebarIcon";
import { useAuth } from "../../auth/hooks/useAuth";
import AdminPageHeader from "../../admin/components/AdminPageHeader";
import Notice from "../../admin/components/Notice";
import { Skeleton } from "../../../shared/components/Skeleton";
import { getInitials } from "../../../shared/utils/initials";
import { moderatorPages } from "../config/ModeratorSidebar";
import useModeratorOverviewStats from "../hooks/useModeratorOverviewStats";
import "../../admin/pages/admin-pages.css";

function ModeratorOverviewPage() {
  const { user } = useAuth();
  const { stats, isLoading, error, refetch } = useModeratorOverviewStats();

  const sections = moderatorPages.filter(
    (page) => page.path !== "/moderator/overview"
  );

  return (
    <section className="admin-page workspace-page">
      <AdminPageHeader
        title={
          <>
            Moderator <em>dashboard</em>
          </>
        }
      />

      <section className="ws-hero" aria-label="Welcome back">
        <div className="ws-hero__intro">
          <span className="ws-hero__avatar" aria-hidden="true">
            {user?.profilePhotoUrl ? (
              <img src={user.profilePhotoUrl} alt="" />
            ) : (
              getInitials(user?.fullName ?? "Moderator", "MO")
            )}
          </span>
          <div>
            <h2 className="ws-hero__title">
              Welcome back, <em>{user?.fullName?.split(" ")[0] ?? "Moderator"}</em>
            </h2>
            <p className="ws-hero__meta">
              <span className="ws-hero__role">Moderator</span>
            </p>
          </div>
        </div>

      </section>

      <div
        className="admin-overview__stats"
        aria-label="Moderation statistics"
      >
        <article className="ws-kpi ws-kpi--lavender">
          <div className="ws-kpi__top">
            <span className="ws-kpi__label">Accounts in directory</span>
            <span className="ws-kpi__icon" aria-hidden="true">
              <UsersRound size={19} />
            </span>
          </div>
          <strong className="ws-kpi__value">
            {isLoading || !stats ? <Skeleton width={52} height={30} radius={8} /> : stats.totalAccounts}
          </strong>
          <div className="ws-kpi__footer">
            <span className="ws-kpi__pill ws-kpi__pill--lavender">
              Full directory
            </span>
            <Link to="/moderator/sanctions" className="ws-kpi__link">
              Review accounts →
            </Link>
          </div>
        </article>

        <article className="ws-kpi ws-kpi--rose">
          <div className="ws-kpi__top">
            <span className="ws-kpi__label">Restricted accounts</span>
            <span className="ws-kpi__icon" aria-hidden="true">
              <ShieldCheck size={19} />
            </span>
          </div>
          <strong className="ws-kpi__value">
            {isLoading || !stats ? <Skeleton width={52} height={30} radius={8} /> : stats.restrictedAccounts}
          </strong>
          <div className="ws-kpi__footer">
            <span className="ws-kpi__pill ws-kpi__pill--rose">
              Suspended or banned
            </span>
            <Link to="/moderator/sanctions" className="ws-kpi__link">
              View accounts →
            </Link>
          </div>
        </article>

        <article className="ws-kpi ws-kpi--amber">
          <div className="ws-kpi__top">
            <span className="ws-kpi__label">Active sanctions</span>
            <span className="ws-kpi__icon" aria-hidden="true">
              <UserCheck size={19} />
            </span>
          </div>
          <strong className="ws-kpi__value">
            {isLoading || !stats ? <Skeleton width={52} height={30} radius={8} /> : stats.activeSanctions}
          </strong>
          <div className="ws-kpi__footer">
            <span className="ws-kpi__pill ws-kpi__pill--amber">
              Currently in force
            </span>
            <Link
              to="/moderator/reports?tab=history"
              className="ws-kpi__link"
            >
              Review sanctions →
            </Link>
          </div>
        </article>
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

      <div className="admin-overview__heading">
        <div>
          <span className="admin-overview__eyebrow">Workspace</span>
          <h2>Moderation sections</h2>
        </div>
      </div>

      <div className="admin-overview__links">
        {sections.map((page) => (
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
            <span className="admin-link-card__arrow" aria-hidden="true">
              →
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export default ModeratorOverviewPage;
