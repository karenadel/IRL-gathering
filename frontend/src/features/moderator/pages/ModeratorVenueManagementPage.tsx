import AdminPageHeader from "../../admin/components/AdminPageHeader";
import BackendSupportNotice from "../../admin/components/BackendSupportNotice";
import DataTable, {
  type DataTableColumn,
} from "../../admin/components/DataTable";
import Notice from "../../admin/components/Notice";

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
  return (
    <section className="admin-page">
      <AdminPageHeader
        eyebrow="Moderator workspace"
        title={
          <>
            Venue <em>management</em>
          </>
        }
        description="Review venues suggested by students, inspect their details and manage the approval process."
      />

      <BackendSupportNotice
        title="Venue review is not available yet"
        items={[
          "List venues for moderators.",
          "Filter by pending, approved or rejected venues.",
          "Open a venue and inspect the student who suggested it.",
          "Approve a venue and record the reviewing moderator.",
          "Reject a venue with a mandatory reason.",
        ]}
      >
        <p>
          The student venue catalog is restricted to students, and the
          administrator venue endpoint is restricted to administrators. An
          approved moderator receives <code>403 ROLE_FORBIDDEN</code> from both.
        </p>
        <p>
          The current <code>Venue</code> model also has no{" "}
          <code>approvalStatus</code>, <code>reviewedAt</code>,{" "}
          <code>decisionReason</code> or <code>reviewedByModeratorId</code>. It
          stores only the name, area, address, location link, creator and an
          optional creation timestamp.
        </p>
      </BackendSupportNotice>

      <div className="admin-toolbar">
        <label className="admin-field">
          <span>Search venues</span>
          <input
            type="search"
            placeholder="Venue search is unavailable for moderators"
            disabled
          />
        </label>

        <label className="admin-field">
          <span>Approval status</span>
          <select disabled defaultValue="unavailable">
            <option value="unavailable">Not supported by the backend</option>
          </select>
        </label>
      </div>

      <p className="admin-table-hint">
        These controls are disabled because no moderator venue endpoint or
        approval field exists.
      </p>

      <DataTable
        columns={columns}
        rows={[]}
        getRowKey={(venue) => venue.id}
        caption="Venue review queue"
        emptyTitle="Venue data is unavailable"
        emptyMessage="The backend does not expose a venue list that a moderator is authorized to read, so no venue records can be shown."
        minWidth={980}
      />

      <Notice tone="info" title="What the backend can do today">
        <p>
          Students can create venues through <code>POST /api/venues</code>, and
          administrators can list or create venues through{" "}
          <code>/api/admin/venues</code>. There is no approval workflow,
          rejection reason or reviewer field in the current schema.
        </p>
      </Notice>
    </section>
  );
}

export default ModeratorVenueManagementPage;
