import { useEffect, useState } from "react";
import AdminPageHeader from "../../admin/components/AdminPageHeader";
import CollapsibleSection from "../../admin/components/CollapsibleSection";
import DataTable, {
  type DataTableColumn,
} from "../../admin/components/DataTable";
import Modal from "../../admin/components/Modal";
import Notice from "../../admin/components/Notice";
import { StatusBadge } from "../../admin/components/StatusBadge";
import { IdentityCell } from "../../admin/components/WorkspaceUI";
import { formatAdminDate } from "../../admin/utils/formatAdminDate";
import { DetailLoadingSkeleton } from "../../../shared/components/Skeleton";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import { getInitials } from "../../../shared/utils/initials";
import { useDebouncedValue } from "../../../shared/hooks/useDebouncedValue";
import {
  getModeratorAnnouncement,
  listModeratorAnnouncements,
  removeModeratorAnnouncement,
  restoreModeratorAnnouncement,
  type AnnouncementStateFilter,
  type ModeratorAnnouncement,
  type ModeratorAnnouncementDetail,
  type ModeratorAnnouncementPage,
} from "../api/moderator.api";
import "../../admin/pages/admin-pages.css";
function ModeratorAnnouncementReviewPage() {
  const [search, setSearch] = useState("");
  const [state, setState] = useState<AnnouncementStateFilter>("all");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ModeratorAnnouncementPage | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [selected, setSelected] = useState<ModeratorAnnouncementDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<{ id: string; title: string } | null>(null);
  const [reason, setReason] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const debouncedSearch = useDebouncedValue(search, 300);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setIsLoading(true);
      setError(null);
      void listModeratorAnnouncements({
        search: debouncedSearch,
        state,
        category,
        page,
      })
        .then((result) => {
          if (active) setData(result);
        })
        .catch((caught: unknown) => {
          if (active) {
            setData(null);
            setError(getApiError(caught).message);
          }
        })
        .finally(() => {
          if (active) setIsLoading(false);
        });
    });
    return () => {
      active = false;
    };
  }, [debouncedSearch, state, category, page, revision]);

  async function openDetails(announcement: ModeratorAnnouncement) {
    setSelected(null);
    setActionError(null);
    setDetailLoading(true);
    try {
      setSelected(await getModeratorAnnouncement(announcement.id));
    } catch (caught) {
      setError(getApiError(caught).message);
    } finally {
      setDetailLoading(false);
    }
  }

  async function confirmRemove() {
    if (!removeTarget || actionBusy) return;
    if (!reason.trim()) {
      setActionError("A removal reason is required.");
      return;
    }
    setActionBusy(true);
    setActionError(null);
    try {
      await removeModeratorAnnouncement(removeTarget.id, reason.trim());
      setNotice(`“${removeTarget.title}” was removed from student feeds.`);
      setRemoveTarget(null);
      setReason("");
      setSelected(null);
      setRevision((value) => value + 1);
    } catch (caught) {
      setActionError(getApiError(caught).message);
    } finally {
      setActionBusy(false);
    }
  }

  async function restore(announcement: ModeratorAnnouncementDetail) {
    if (actionBusy) return;
    setActionBusy(true);
    setActionError(null);
    try {
      await restoreModeratorAnnouncement(announcement.id);
      setNotice(`“${announcement.title}” was restored.`);
      setSelected(null);
      setRevision((value) => value + 1);
    } catch (caught) {
      setActionError(getApiError(caught).message);
    } finally {
      setActionBusy(false);
    }
  }

  const columns: DataTableColumn<ModeratorAnnouncement>[] = [
    {
      key: "title",
      header: "Title",
      width: "21%",
      minWidth: 170,
      render: (announcement) => (
        <IdentityCell
          name={announcement.title}
          secondary={`By ${announcement.organizationName}`}
        />
      ),
    },
    {
      key: "organization",
      header: "Organization",
      width: "16%",
      minWidth: 130,
      render: (announcement) => (
        <span className="admin-table__secondary">
          {announcement.organizationName}
        </span>
      ),
    },
    {
      key: "category",
      header: "Category",
      width: "11%",
      minWidth: 100,
      render: (announcement) => (
        <span className="admin-table__secondary">{announcement.category}</span>
      ),
    },
    {
      key: "state",
      header: "State",
      width: "10%",
      nowrap: true,
      render: (announcement) => (
        <StatusBadge
          tone={
            announcement.removed
              ? "danger"
              : announcement.state === "published"
                ? "success"
                : announcement.state === "closed"
                  ? "warning"
                  : announcement.state === "draft"
                    ? "info"
                    : "neutral"
          }
        >
          {announcement.state}
        </StatusBadge>
      ),
    },
    {
      key: "window",
      header: "Publish window",
      width: "20%",
      minWidth: 190,
      render: (announcement) => (
        <span className="admin-table__secondary">
          {formatAdminDate(announcement.publishStartAt)} →{" "}
          {formatAdminDate(announcement.publishEndAt)}
        </span>
      ),
    },
    {
      key: "created",
      header: "Created",
      width: "12%",
      nowrap: true,
      render: (announcement) => (
        <span className="admin-table__secondary">
          {formatAdminDate(announcement.createdAt)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      nowrap: true,
      render: (announcement) => (
        <button
          type="button"
          className="admin-button admin-button--small"
          onClick={() => void openDetails(announcement)}
        >
          View
        </button>
      ),
    },
  ];

  return (
    <section className="admin-page workspace-page">
      <AdminPageHeader
        title={
          <>
            Announcement <em>moderation</em>
          </>
        }
      />

      {notice && (
        <Notice tone="success" title="Announcement updated">
          {notice}
        </Notice>
      )}

      <div className="admin-toolbar">
        <label className="admin-field">
          <span>Search announcements</span>
          <input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search by title, description or organization"
            maxLength={150}
            autoComplete="off"
          />
        </label>

        <label className="admin-field">
          <span>State</span>
          <select
            value={state}
            onChange={(event) => {
              setState(event.target.value as AnnouncementStateFilter);
              setPage(1);
            }}
          >
            <option value="all">All states</option>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="closed">Closed</option>
            <option value="withdrawn">Withdrawn</option>
            <option value="removed">Removed</option>
          </select>
        </label>

        <label className="admin-field">
          <span>Category</span>
          <input
            type="text"
            value={category}
            maxLength={80}
            placeholder="Optional category"
            onChange={(event) => {
              setCategory(event.target.value);
              setPage(1);
            }}
          />
        </label>
      </div>

      {error && (
        <Notice tone="error" title="Couldn't load announcements">
          {error}{" "}
          <button
            type="button"
            className="admin-link-button"
            onClick={() => setRevision((value) => value + 1)}
          >
            Try again
          </button>
        </Notice>
      )}

      <DataTable
        columns={columns}
        rows={data?.announcements ?? []}
        getRowKey={(announcement) => announcement.id}
        isLoading={isLoading}
        caption="Moderator announcement list"
        emptyTitle={error ? "Announcements are unavailable" : "No announcements found"}
        emptyMessage={
          error
            ? "Use the retry action above to load the list again."
            : "Try a different search, state or category."
        }
        minWidth={980}
      />

      {data && (
        <div className="admin-table-footer">
          <span className="admin-table-meta">
            Showing {data.announcements.length} of {data.total} announcements
          </span>
          <div className="admin-table__actions">
            <button
              type="button"
              className="admin-button admin-button--small"
              disabled={isLoading || page === 1}
              onClick={() => setPage((value) => value - 1)}
            >
              Previous
            </button>
            <button
              type="button"
              className="admin-button admin-button--small"
              disabled={isLoading || !data.hasMore}
              onClick={() => setPage((value) => value + 1)}
            >
              Next
            </button>
          </div>
        </div>
      )}

      {detailLoading && (
        <DetailLoadingSkeleton
          label="Loading announcement details"
          className="admin-detail-skeleton"
        />
      )}

      {selected && !detailLoading && (
        <Modal
          title={selected.title}
          onClose={() => setSelected(null)}
          size="lg"
          footer={
            <>
              <button
                type="button"
                className="admin-button"
                onClick={() => setSelected(null)}
              >
                Close
              </button>
              {selected.removed ? (
                <button
                  type="button"
                  className="admin-button admin-button--primary"
                  disabled={actionBusy}
                  onClick={() => void restore(selected)}
                >
                  Restore
                </button>
              ) : (
                <button
                  type="button"
                  className="admin-button admin-button--danger"
                  disabled={actionBusy}
                  onClick={() => {
                    setActionError(null);
                    setReason("");
                    setRemoveTarget({ id: selected.id, title: selected.title });
                  }}
                >
                  Remove
                </button>
              )}
            </>
          }
        >
          {actionError && (
            <Notice tone="error" title="Couldn't complete the action">
              {actionError}
            </Notice>
          )}
          <div className="admin-detail-head">
            <span className="admin-detail-head__avatar admin-detail-head__avatar--rounded" aria-hidden="true">
              {getInitials(selected.organization.name, "OR")}
            </span>
            <div className="admin-detail-head__meta">
              <strong>{selected.title}</strong>
              <span>{selected.organization.name} · {selected.category}</span>
            </div>
            <div className="admin-badge-row">
              <StatusBadge tone={selected.removed ? "danger" : "info"}>
                {selected.state}
              </StatusBadge>
            </div>
          </div>

          <CollapsibleSection title="Engagement summary" defaultOpen>
            <div className="admin-mini-stats">
              <div className="admin-mini-stat">
                <strong className="admin-mini-stat__value">{selected.savedCount}</strong>
                <span className="admin-mini-stat__label">Saved by students</span>
              </div>
              <div className="admin-mini-stat">
                <strong className="admin-mini-stat__value">{selected.reportCount}</strong>
                <span className="admin-mini-stat__label">Reports filed</span>
              </div>
              <div className="admin-mini-stat">
                <strong className="admin-mini-stat__value" style={{ fontSize: 20, paddingTop: 6 }}>
                  {selected.state}
                </strong>
                <span className="admin-mini-stat__label">Current state</span>
              </div>
            </div>
          </CollapsibleSection>

          <CollapsibleSection title="Announcement details" defaultOpen>
            <div className="admin-detail-grid">
              <div className="admin-detail">
                <span className="admin-detail__label">Organizer</span>
                <span className="admin-detail__value">
                  {selected.organizer.fullName} ({selected.organizer.email})
                </span>
              </div>
              <div className="admin-detail admin-detail--lavender">
                <span className="admin-detail__label">Organization</span>
                <span className="admin-detail__value">
                  {selected.organization.name} · {selected.organization.type}
                </span>
              </div>
              <div className="admin-detail admin-detail--full admin-detail--cream">
                <span className="admin-detail__label">Publish window</span>
                <span className="admin-detail__value">
                  {formatAdminDate(selected.publishStartAt)} →{" "}
                  {formatAdminDate(selected.publishEndAt)}
                </span>
              </div>
              <div className="admin-detail admin-detail--full">
                <span className="admin-detail__label">Description</span>
                <span className="admin-detail__value">{selected.description}</span>
              </div>
              {selected.locationOrLink && (
                <div className="admin-detail admin-detail--full">
                  <span className="admin-detail__label">Location or link</span>
                  <span className="admin-detail__value">{selected.locationOrLink}</span>
                </div>
              )}
              {selected.offerDetails && (
                <div className="admin-detail admin-detail--full">
                  <span className="admin-detail__label">Offer details</span>
                  <span className="admin-detail__value">{selected.offerDetails}</span>
                </div>
              )}
              {selected.removed && (
                <>
                  <div className="admin-detail">
                    <span className="admin-detail__label">Removed by</span>
                    <span className="admin-detail__value">
                      {selected.removedBy
                        ? `${selected.removedBy.fullName} (#${selected.removedBy.id})`
                        : "—"}
                    </span>
                  </div>
                  <div className="admin-detail">
                    <span className="admin-detail__label">Removed at</span>
                    <span className="admin-detail__value">
                      {formatAdminDate(selected.removedAt)}
                    </span>
                  </div>
                </>
              )}
            </div>
          </CollapsibleSection>
        </Modal>
      )}

      {removeTarget && (
        <Modal
          title="Remove announcement?"
          description={removeTarget.title}
          tone="danger"
          onClose={() => {
            if (!actionBusy) setRemoveTarget(null);
          }}
          footer={
            <>
              <button
                type="button"
                className="admin-button"
                disabled={actionBusy}
                onClick={() => setRemoveTarget(null)}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="moderator-announcement-remove-form"
                className="admin-button admin-button--danger"
                disabled={actionBusy}
              >
                {actionBusy ? "Removing…" : "Confirm removal"}
              </button>
            </>
          }
        >
          <Notice tone="warning" title="Reversible moderation action">
            Students will no longer see this announcement in feeds or saved lists until it is restored.
          </Notice>

          <form
            id="moderator-announcement-remove-form"
            className="admin-modal-form"
            onSubmit={(event) => {
              event.preventDefault();
              void confirmRemove();
            }}
          >
            <div className="admin-modal-card">
              <label className="admin-field" htmlFor="announcement-remove-reason">
                <span>Reason (required)</span>
                <textarea
                  id="announcement-remove-reason"
                  value={reason}
                  rows={4}
                  maxLength={2000}
                  required
                  disabled={actionBusy}
                  placeholder="Document why this announcement is being removed for the moderation log."
                  onChange={(event) => setReason(event.target.value)}
                />
              </label>
            </div>
            {actionError && (
              <Notice tone="error" title="Couldn't remove announcement">
                {actionError}
              </Notice>
            )}
          </form>
        </Modal>
      )}
    </section>
  );
}

export default ModeratorAnnouncementReviewPage;
