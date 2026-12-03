import AdminPageHeader from "../../admin/components/AdminPageHeader";
import BackendSupportNotice from "../../admin/components/BackendSupportNotice";
import DataTable, {
  type DataTableColumn,
} from "../../admin/components/DataTable";
import Notice from "../../admin/components/Notice";

import "../../admin/pages/admin-pages.css";

interface OutingRow {
  id: string;
  title: string;
  host: string;
  venue: string;
  interest: string;
  startAt: string;
  endAt: string;
  capacity: number;
  status: string;
}

const columns: DataTableColumn<OutingRow>[] = [
  {
    key: "title",
    header: "Outing title",
    render: (outing) => (
      <span className="admin-table__primary">{outing.title}</span>
    ),
  },
  {
    key: "host",
    header: "Host",
    render: (outing) => (
      <span className="admin-table__secondary">{outing.host}</span>
    ),
  },
  {
    key: "venue",
    header: "Venue",
    render: (outing) => (
      <span className="admin-table__secondary">{outing.venue}</span>
    ),
  },
  {
    key: "interest",
    header: "Interest",
    render: (outing) => (
      <span className="admin-table__secondary">{outing.interest}</span>
    ),
  },
  {
    key: "startAt",
    header: "Starts",
    render: (outing) => (
      <span className="admin-table__secondary">{outing.startAt}</span>
    ),
  },
  {
    key: "endAt",
    header: "Ends",
    render: (outing) => (
      <span className="admin-table__secondary">{outing.endAt}</span>
    ),
  },
  {
    key: "capacity",
    header: "Capacity",
    render: (outing) => (
      <span className="admin-table__secondary">{outing.capacity}</span>
    ),
  },
  {
    key: "status",
    header: "Status",
    render: (outing) => (
      <span className="admin-table__secondary">{outing.status}</span>
    ),
  },
];

function ModeratorOutingModerationPage() {
  return (
    <section className="admin-page">
      <AdminPageHeader
        eyebrow="Moderator workspace"
        title={
          <>
            Outing <em>moderation</em>
          </>
        }
        description="Monitor outings and act on content that breaks the community rules without deleting the underlying record."
      />

      <BackendSupportNotice
        title="Outing moderation is not available yet"
        items={[
          "List outings for moderators, including completed and cancelled outings.",
          "Search by title or host and filter by venue, status or date.",
          "Open an outing's full details and related reports.",
          "Remove an outing with a mandatory reason.",
          "Restore a removed outing if that workflow is supported.",
        ]}
      >
        <p>
          Every outing route requires the student role. Moderators cannot use
          the discovery, detail, cancel or complete endpoints. There is no
          moderator outing route.
        </p>
        <p>
          The current <code>Outing</code> model has no{" "}
          <code>removedByUserId</code>, <code>removedAt</code> or{" "}
          <code>removalReason</code>. Its <code>status</code> is a free-form
          string used today for <code>open</code>, <code>cancelled</code> and{" "}
          <code>completed</code>.
        </p>
      </BackendSupportNotice>

      <div className="admin-toolbar">
        <label className="admin-field">
          <span>Search outings</span>
          <input
            type="search"
            placeholder="Outing search is unavailable for moderators"
            disabled
          />
        </label>

        <label className="admin-field">
          <span>Outing status</span>
          <select disabled defaultValue="unavailable">
            <option value="unavailable">Unavailable</option>
          </select>
        </label>

        <label className="admin-field">
          <span>Date range</span>
          <input type="date" disabled />
        </label>
      </div>

      <p className="admin-table-hint">
        These controls are disabled because the backend does not expose an
        outing endpoint for moderators.
      </p>

      <DataTable
        columns={columns}
        rows={[]}
        getRowKey={(outing) => outing.id}
        caption="Outing moderation queue"
        emptyTitle="Outing data is unavailable"
        emptyMessage="The backend does not expose an outing list that a moderator is authorized to read, so no outings can be displayed."
        minWidth={1180}
      />

      <Notice tone="info" title="What the backend can do today">
        <p>
          Students host and manage their own outings. Hosts can update, cancel
          or complete an open outing, and discovery hides private venue details
          from students who are not approved participants. None of these routes
          can be used by a moderator.
        </p>
      </Notice>
    </section>
  );
}

export default ModeratorOutingModerationPage;
