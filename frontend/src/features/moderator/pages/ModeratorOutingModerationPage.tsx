import { useState } from "react";

import AdminPageHeader from "../../admin/components/AdminPageHeader";
import BackendSupportNotice from "../../admin/components/BackendSupportNotice";
import DataTable, {
  type DataTableColumn,
} from "../../admin/components/DataTable";
import ModerationActionModal from "../../admin/components/ModerationActionModal";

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
  const [previewOpen, setPreviewOpen] = useState(false);

  return (
    <section className="admin-page">
      <AdminPageHeader
        title={
          <>
            Outing <em>moderation</em>
          </>
        }
        description={
          <p>
            Monitor outings, inspect related reports and preview the removal
            workflow.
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
          Outing routes currently require the student role, and there is no
          moderator outing endpoint yet.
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

      <DataTable
        columns={columns}
        rows={[]}
        getRowKey={(outing) => outing.id}
        caption="Outing moderation queue"
        emptyTitle="Outing data is unavailable"
        emptyMessage="The backend does not expose a moderator outing list yet."
        minWidth={1180}
      />

      {previewOpen && (
        <ModerationActionModal
          kind="outing"
          onClose={() => setPreviewOpen(false)}
        />
      )}
    </section>
  );
}

export default ModeratorOutingModerationPage;
