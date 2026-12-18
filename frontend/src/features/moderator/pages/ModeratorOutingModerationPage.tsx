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
  getModeratorOuting,
  listModeratorOutings,
  removeModeratorOuting,
  restoreModeratorOuting,
  type ModeratorOuting,
  type ModeratorOutingDetail,
  type ModeratorOutingPage,
  type ModeratorOutingStateFilter,
} from "../api/moderator.api";
import "../../admin/pages/admin-pages.css";
type RemoveTarget = { id: string; title: string } | null;
function ModeratorOutingModerationPage() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<ModeratorOutingStateFilter>("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ModeratorOutingPage | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [selected, setSelected] = useState<ModeratorOutingDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<RemoveTarget>(null);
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
      void listModeratorOutings({
        search: debouncedSearch,
        status,
        from,
        to,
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
  }, [debouncedSearch, status, from, to, page, revision]);

  async function openDetails(outing: ModeratorOuting) {
    setSelected(null);
    setDetailLoading(true);
    setNotice(null);
    setActionError(null);
    try {
      setSelected(await getModeratorOuting(outing.id));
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
      await removeModeratorOuting(removeTarget.id, reason.trim());
      setNotice(`“${removeTarget.title}” was removed from discovery.`);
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

  async function restore(outing: ModeratorOutingDetail) {
    if (actionBusy) return;
    setActionBusy(true);
    setActionError(null);
    try {
      await restoreModeratorOuting(outing.id);
      setNotice(`“${outing.title}” was restored.`);
      setSelected(null);
      setRevision((value) => value + 1);
    } catch (caught) {
      setActionError(getApiError(caught).message);
    } finally {
      setActionBusy(false);
    }
  }

  const columns: DataTableColumn<ModeratorOuting>[] = [
    {
      key: "title",
      header: "Outing title",
      width: "20%",
      minWidth: 170,
      render: (outing) => (
        <IdentityCell
          name={outing.title}
          secondary={`Host: ${outing.host.fullName}`}
        />
      ),
    },
    {
      key: "host",
      header: "Host",
      width: "13%",
      minWidth: 120,
      render: (outing) => (
        <span className="admin-table__secondary">{outing.host.fullName}</span>
      ),
    },
    {
      key: "venue",
      header: "Venue",
      width: "16%",
      minWidth: 140,
      render: (outing) => (
        <span className="admin-table__secondary">{outing.venue.name}</span>
      ),
    },
    {
      key: "interest",
      header: "Interest",
      width: "13%",
      minWidth: 110,
      render: (outing) => (
        <span className="admin-table__secondary">{outing.interest.name}</span>
      ),
    },
    {
      key: "start",
      header: "Starts",
      width: "12%",
      nowrap: true,
      render: (outing) => (
        <span className="admin-table__secondary">
          {formatAdminDate(outing.startAt)}
        </span>
      ),
    },
    {
      key: "participants",
      header: "Participants",
      width: "10%",
      nowrap: true,
      render: (outing) => `${outing.participantCount}/${outing.capacity}`,
    },
    {
      key: "state",
      header: "State",
      width: "9%",
      nowrap: true,
      render: (outing) => (
        <StatusBadge
          tone={
            outing.removed
              ? "danger"
              : outing.state === "open"
                ? "success"
                : outing.state === "cancelled"
                  ? "warning"
                  : "neutral"
          }
        >
          {outing.state}
        </StatusBadge>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      nowrap: true,
      render: (outing) => (
        <button
          type="button"
          className="admin-button admin-button--small"
          onClick={() => void openDetails(outing)}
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
            Outing <em>moderation</em>
          </>
        }
      />

      {notice && <Notice tone="success" title="Outing updated">{notice}</Notice>}

      <div className="admin-toolbar">
        <label className="admin-field">
          <span>Search outings</span>
          <input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search by title, venue or interest"
            maxLength={150}
            autoComplete="off"
          />
        </label>

        <label className="admin-field">
          <span>Outing state</span>
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as ModeratorOutingStateFilter);
              setPage(1);
            }}
          >
            <option value="all">All states</option>
            <option value="open">Open</option>
            <option value="cancelled">Cancelled</option>
            <option value="completed">Completed</option>
            <option value="removed">Removed</option>
          </select>
        </label>

        <label className="admin-field">
          <span>From</span>
          <input
            type="date"
            value={from}
            onChange={(event) => {
              setFrom(event.target.value);
              setPage(1);
            }}
          />
        </label>

        <label className="admin-field">
          <span>To</span>
          <input
            type="date"
            value={to}
            onChange={(event) => {
              setTo(event.target.value);
              setPage(1);
            }}
          />
        </label>
      </div>

      {error && (
        <Notice tone="error" title="Couldn't load outings">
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
        rows={data?.outings ?? []}
        getRowKey={(outing) => outing.id}
        isLoading={isLoading}
        caption="Moderator outing list"
        emptyTitle={error ? "Outings are unavailable" : "No outings found"}
        emptyMessage={
          error
            ? "Use the retry action above to load the list again."
            : "Try a different search, state or date range."
        }
        minWidth={1100}
      />

      {data && (
        <div className="admin-table-footer">
          <span className="admin-table-meta">
            Showing {data.outings.length} of {data.total} outings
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
          label="Loading outing details"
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
              <button type="button" className="admin-button" onClick={() => setSelected(null)}>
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
              {getInitials(selected.title, "OT")}
            </span>
            <div className="admin-detail-head__meta">
              <strong>{selected.title}</strong>
              <span>{selected.venue.name} · {selected.interest.name}</span>
            </div>
            <div className="admin-badge-row">
              <StatusBadge tone={selected.removed ? "danger" : "info"}>
                {selected.state}
              </StatusBadge>
            </div>
          </div>

          <CollapsibleSection title="Activity snapshot" defaultOpen>
            <div className="admin-mini-stats">
              <div className="admin-mini-stat">
                <strong className="admin-mini-stat__value">
                  {selected.participantCount}/{selected.capacity}
                </strong>
                <span className="admin-mini-stat__label">Participants</span>
              </div>
              <div className="admin-mini-stat">
                <strong className="admin-mini-stat__value">{selected.reportCount}</strong>
                <span className="admin-mini-stat__label">Reports filed</span>
              </div>
              <div className="admin-mini-stat">
                <strong className="admin-mini-stat__value">
                  {selected.budgetPerPerson ?? "Free"}
                </strong>
                <span className="admin-mini-stat__label">Budget per person</span>
              </div>
            </div>
          </CollapsibleSection>

          <CollapsibleSection title="Host, venue & schedule" defaultOpen>
            <div className="admin-detail-grid">
              <div className="admin-detail">
                <span className="admin-detail__label">Host</span>
                <span className="admin-detail__value">
                  {selected.host.fullName} ({selected.host.email})
                </span>
              </div>
              <div className="admin-detail admin-detail--lavender">
                <span className="admin-detail__label">Host account state</span>
                <span className="admin-detail__value">{selected.host.accountState}</span>
              </div>
              <div className="admin-detail">
                <span className="admin-detail__label">Starts</span>
                <span className="admin-detail__value">
                  {formatAdminDate(selected.startAt)}
                </span>
              </div>
              <div className="admin-detail admin-detail--cream">
                <span className="admin-detail__label">Ends</span>
                <span className="admin-detail__value">
                  {formatAdminDate(selected.endAt)}
                </span>
              </div>
              <div className="admin-detail">
                <span className="admin-detail__label">Audience</span>
                <span className="admin-detail__value">
                  {selected.audienceGender} · years {selected.minAcademicYear ?? "any"}–
                  {selected.maxAcademicYear ?? "any"}
                </span>
              </div>
              <div className="admin-detail">
                <span className="admin-detail__label">State</span>
                <span className="admin-detail__value">
                  <StatusBadge tone={selected.removed ? "danger" : "neutral"}>
                    {selected.state}
                  </StatusBadge>
                </span>
              </div>
              <div className="admin-detail admin-detail--full">
                <span className="admin-detail__label">Venue</span>
                <span className="admin-detail__value">
                  {selected.venue.name} · {selected.venue.address}
                </span>
              </div>
              <div className="admin-detail admin-detail--full">
                <span className="admin-detail__label">Description</span>
                <span className="admin-detail__value">{selected.description}</span>
              </div>
            </div>
          </CollapsibleSection>

          {selected.removed && (
            <CollapsibleSection title="Removal record" defaultOpen>
              <div className="admin-detail-grid">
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
                <div className="admin-detail admin-detail--full">
                  <span className="admin-detail__label">Removal reason</span>
                  <span className="admin-detail__value">
                    {selected.removalReason ?? "—"}
                  </span>
                </div>
              </div>
            </CollapsibleSection>
          )}
        </Modal>
      )}

      {removeTarget && (
        <Modal
          title={`Remove “${removeTarget.title}”?`}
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
                form="moderator-outing-remove-form"
                className="admin-button admin-button--danger"
                disabled={actionBusy}
              >
                {actionBusy ? "Removing…" : "Confirm removal"}
              </button>
            </>
          }
        >
          <Notice tone="warning" title="Reversible moderation action">
            Students will no longer find this outing in discovery, and pending join requests cannot proceed.
          </Notice>

          <form
            id="moderator-outing-remove-form"
            className="admin-modal-form"
            onSubmit={(event) => {
              event.preventDefault();
              void confirmRemove();
            }}
          >
            <div className="admin-modal-card">
              <label className="admin-field" htmlFor="outing-remove-reason">
                <span>Reason (required)</span>
                <textarea
                  id="outing-remove-reason"
                  value={reason}
                  rows={4}
                  maxLength={2000}
                  required
                  disabled={actionBusy}
                  placeholder="Document why this outing is being removed for the moderation log."
                  onChange={(event) => setReason(event.target.value)}
                />
              </label>
            </div>
            {actionError && (
              <Notice tone="error" title="Couldn't remove outing">
                {actionError}
              </Notice>
            )}
          </form>
        </Modal>
      )}
    </section>
  );
}

export default ModeratorOutingModerationPage;
