import { useState } from "react";

import AdminPageHeader from "../../admin/components/AdminPageHeader";
import BackendSupportNotice from "../../admin/components/BackendSupportNotice";
import DataTable, {
  type DataTableColumn,
} from "../../admin/components/DataTable";
import ModerationActionModal from "../../admin/components/ModerationActionModal";

import "../../admin/pages/admin-pages.css";

interface VenueRow {
  id: string;
  name: string;
  generalArea: string | null;
  address: string;
  locationLink: string | null;
  suggestedBy: string | null;
  createdAt: string | null;
}

const columns: DataTableColumn<VenueRow>[] = [
  {
    key: "name",
    header: "Venue name",
    render: (venue) => (
      <span className="admin-table__primary">{venue.name}</span>
    ),
  },
  {
    key: "area",
    header: "General area",
    render: (venue) => (
      <span className="admin-table__secondary">
        {venue.generalArea ?? "—"}
      </span>
    ),
  },
  {
    key: "address",
    header: "Address",
    render: (venue) => (
      <span className="admin-table__secondary">{venue.address}</span>
    ),
  },
  {
    key: "location",
    header: "Location",
    render: (venue) =>
      venue.locationLink ? (
        <a
          className="admin-link-button"
          href={venue.locationLink}
          target="_blank"
          rel="noreferrer"
        >
          Open location
        </a>
      ) : (
        <span className="admin-table__secondary">—</span>
      ),
  },
  {
    key: "suggestedBy",
    header: "Suggested by",
    render: (venue) => (
      <span className="admin-table__secondary">
        {venue.suggestedBy ?? "—"}
      </span>
    ),
  },
  {
    key: "createdAt",
    header: "Submission date",
    render: (venue) => (
      <span className="admin-table__secondary">
        {venue.createdAt ?? "—"}
      </span>
    ),
  },
];

function ModeratorVenueManagementPage() {
  const [previewOpen, setPreviewOpen] = useState(false);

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
            Student-created venue moderation. The queue and action panel are
            ready; the moderator endpoint is not.
          </p>
        }
        actions={
          <button
            type="button"
            className="admin-button"
            onClick={() => setPreviewOpen(true)}
          >
            Preview actions
          </button>
        }
      />

      <BackendSupportNotice
        title="Venue moderation is not available yet"
        items={[
          "List venues for moderators.",
          "Open a venue and inspect the student who suggested it.",
          "Handle reports about venue content if that workflow is agreed.",
        ]}
      >
        <p>
          The student and administrator venue endpoints return{" "}
          <code>403 ROLE_FORBIDDEN</code> for moderators. No moderator venue
          endpoint is implemented yet.
        </p>
      </BackendSupportNotice>

      <div className="admin-toolbar admin-toolbar--single">
        <label className="admin-field">
          <span>Search venues</span>
          <input
            type="search"
            placeholder="Venue search is unavailable for moderators"
            disabled
          />
        </label>
      </div>

      <DataTable
        columns={columns}
        rows={[]}
        getRowKey={(venue) => venue.id}
        caption="Venue records"
        emptyTitle="Venue data is unavailable"
        emptyMessage="The backend does not expose a moderator venue list yet."
        minWidth={980}
      />

      {previewOpen && (
        <ModerationActionModal
          kind="venue"
          onClose={() => setPreviewOpen(false)}
        />
      )}
    </section>
  );
}

export default ModeratorVenueManagementPage;
