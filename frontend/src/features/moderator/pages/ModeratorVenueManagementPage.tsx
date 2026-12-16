import { useEffect, useState } from "react";

import AdminPageHeader from "../../admin/components/AdminPageHeader";
import CollapsibleSection from "../../admin/components/CollapsibleSection";
import DataTable, {
  type DataTableColumn,
} from "../../admin/components/DataTable";
import Modal from "../../admin/components/Modal";
import Notice from "../../admin/components/Notice";
import { StatusBadge } from "../../admin/components/StatusBadge";
import { formatAdminDate } from "../../admin/utils/formatAdminDate";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import { getInitials } from "../../../shared/utils/initials";
import { useDebouncedValue } from "../../../shared/hooks/useDebouncedValue";
import {
  listModeratorVenues,
  type ModeratorVenue,
  type ModeratorVenuePage,
  type VenueSourceFilter,
} from "../api/moderator.api";

import "../../admin/pages/admin-pages.css";

function ModeratorVenueManagementPage() {
  const [search, setSearch] = useState("");
  const [source, setSource] = useState<VenueSourceFilter>("student");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ModeratorVenuePage | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [selected, setSelected] = useState<ModeratorVenue | null>(null);

  const debouncedSearch = useDebouncedValue(search, 300);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setIsLoading(true);
      setError(null);
      void listModeratorVenues({
        search: debouncedSearch,
        source,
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
  }, [debouncedSearch, source, page, revision]);

  const columns: DataTableColumn<ModeratorVenue>[] = [
    {
      key: "name",
      header: "Venue name",
      width: "21%",
      minWidth: 160,
      render: (venue) => (
        <span className="admin-table__primary">{venue.name}</span>
      ),
    },
    {
      key: "area",
      header: "General area",
      width: "14%",
      minWidth: 120,
      render: (venue) => (
        <span className="admin-table__secondary">
          {venue.generalArea ?? "—"}
        </span>
      ),
    },
    {
      key: "address",
      header: "Address",
      width: "29%",
      minWidth: 200,
      render: (venue) => (
        <span className="admin-table__secondary">{venue.address}</span>
      ),
    },
    {
      key: "source",
      header: "Source",
      width: "14%",
      nowrap: true,
      render: (venue) => (
        <StatusBadge tone={venue.source === "student" ? "info" : "neutral"}>
          {venue.source === "student" ? "Student-suggested" : "Official"}
        </StatusBadge>
      ),
    },
    {
      key: "outings",
      header: "Outings",
      width: "7%",
      nowrap: true,
      render: (venue) => venue.outingCount,
    },
    {
      key: "created",
      header: "Submitted",
      width: "13%",
      nowrap: true,
      render: (venue) => (
        <span className="admin-table__secondary">
          {formatAdminDate(venue.createdAt)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      nowrap: true,
      render: (venue) => (
        <button
          type="button"
          className="admin-button admin-button--small"
          onClick={() => setSelected(venue)}
        >
          View
        </button>
      ),
    },
  ];

  return (
    <section className="admin-page">
      <AdminPageHeader
        title={
          <>
            Venue <em>management</em>
          </>
        }
        description={
          <p>
            Read-only venue catalog for moderators. Filter to student-suggested
            venues to inspect what was added during outing creation.
          </p>
        }
      />

      <div className="admin-toolbar">
        <label className="admin-field">
          <span>Search venues</span>
          <input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search by name, area or address"
            maxLength={150}
            autoComplete="off"
          />
        </label>

        <label className="admin-field">
          <span>Source</span>
          <select
            value={source}
            onChange={(event) => {
              setSource(event.target.value as VenueSourceFilter);
              setPage(1);
            }}
          >
            <option value="student">Student-suggested</option>
            <option value="admin">Official</option>
            <option value="all">All sources</option>
          </select>
        </label>
      </div>

      {error && (
        <Notice tone="error" title="Couldn't load venues">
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
        rows={data?.venues ?? []}
        getRowKey={(venue) => venue.id}
        isLoading={isLoading}
        caption="Moderator venue catalog"
        emptyTitle={error ? "Venues are unavailable" : "No venues found"}
        emptyMessage={
          error
            ? "Use the retry action above to load the catalog again."
            : "Try a different search or source."
        }
        minWidth={960}
      />

      {data && (
        <div className="admin-table-footer">
          <span className="admin-table-meta">
            Showing {data.venues.length} of {data.total} venues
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

      {selected && (
        <Modal
          title={selected.name}
          description={selected.generalArea ?? "Venue details"}
          size="lg"
          onClose={() => setSelected(null)}
          footer={
            <button
              type="button"
              className="admin-button"
              onClick={() => setSelected(null)}
            >
              Close
            </button>
          }
        >
          <div className="admin-detail-head">
            <span className="admin-detail-head__avatar admin-detail-head__avatar--rounded" aria-hidden="true">
              {getInitials(selected.name, "VN")}
            </span>
            <div className="admin-detail-head__meta">
              <strong>{selected.name}</strong>
              <span>{selected.generalArea ?? selected.address}</span>
            </div>
            <div className="admin-badge-row">
              <StatusBadge tone={selected.source === "student" ? "info" : "neutral"}>
                {selected.source === "student" ? "Student-suggested" : "Official"}
              </StatusBadge>
              <StatusBadge tone="neutral">
                {selected.outingCount} {selected.outingCount === 1 ? "outing" : "outings"}
              </StatusBadge>
            </div>
          </div>

          <CollapsibleSection title="Location & catalog details" defaultOpen>
            <div className="admin-detail-grid">
              <div className="admin-detail">
                <span className="admin-detail__label">General area</span>
                <span className="admin-detail__value">
                  {selected.generalArea ?? "—"}
                </span>
              </div>
              <div className="admin-detail admin-detail--lavender">
                <span className="admin-detail__label">Source</span>
                <span className="admin-detail__value">
                  {selected.source === "student"
                    ? "Student-suggested"
                    : "Official"}
                </span>
              </div>
              <div className="admin-detail admin-detail--full">
                <span className="admin-detail__label">Address</span>
                <span className="admin-detail__value">{selected.address}</span>
              </div>
              <div className="admin-detail admin-detail--full">
                <span className="admin-detail__label">Location link</span>
                <span className="admin-detail__value">
                  {selected.locationLink ? (
                    <a
                      href={selected.locationLink}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open location ↗
                    </a>
                  ) : (
                    "—"
                  )}
                </span>
              </div>
              <div className="admin-detail">
                <span className="admin-detail__label">Outings using venue</span>
                <span className="admin-detail__value">{selected.outingCount}</span>
              </div>
              <div className="admin-detail">
                <span className="admin-detail__label">Submitted by</span>
                <span className="admin-detail__value">
                  {selected.source === "student"
                    ? `Student #${selected.createdByStudentId}`
                    : `Admin #${selected.createdByAdminId ?? "—"}`}
                </span>
              </div>
              <div className="admin-detail">
                <span className="admin-detail__label">Submitted</span>
                <span className="admin-detail__value">
                  {formatAdminDate(selected.createdAt)}
                </span>
              </div>
              <div className="admin-detail admin-detail--cream">
                <span className="admin-detail__label">Venue ID</span>
                <span className="admin-detail__value">#{selected.id}</span>
              </div>
            </div>
          </CollapsibleSection>
        </Modal>
      )}
    </section>
  );
}

export default ModeratorVenueManagementPage;
