import { useState } from "react";

import AdminPageHeader from "../../admin/components/AdminPageHeader";
import BackendSupportNotice from "../../admin/components/BackendSupportNotice";
import DataTable, {
  type DataTableColumn,
} from "../../admin/components/DataTable";
import ModerationActionModal from "../../admin/components/ModerationActionModal";

import "../../admin/pages/admin-pages.css";

interface AnnouncementRow {
  id: string;
  title: string;
  category: string;
  lifecycleState: string;
  publishStartAt: string;
  publishEndAt: string;
  createdAt: string;
}

const columns: DataTableColumn<AnnouncementRow>[] = [
  {
    key: "title",
    header: "Title",
    render: (announcement) => (
      <span className="admin-table__primary">{announcement.title}</span>
    ),
  },
  {
    key: "category",
    header: "Category",
    render: (announcement) => (
      <span className="admin-table__secondary">{announcement.category}</span>
    ),
  },
  {
    key: "state",
    header: "Lifecycle",
    render: (announcement) => (
      <span className="admin-table__secondary">
        {announcement.lifecycleState}
      </span>
    ),
  },
  {
    key: "publishStart",
    header: "Publish start",
    render: (announcement) => (
      <span className="admin-table__secondary">
        {announcement.publishStartAt}
      </span>
    ),
  },
  {
    key: "publishEnd",
    header: "Publish end",
    render: (announcement) => (
      <span className="admin-table__secondary">
        {announcement.publishEndAt}
      </span>
    ),
  },
  {
    key: "createdAt",
    header: "Created",
    render: (announcement) => (
      <span className="admin-table__secondary">
        {announcement.createdAt}
      </span>
    ),
  },
];

function ModeratorAnnouncementReviewPage() {
  const [previewOpen, setPreviewOpen] = useState(false);

  return (
    <section className="admin-page">
      <AdminPageHeader
        title={
          <>
            Announcement <em>moderation</em>
          </>
        }
        description={
          <p>
            Review reported announcements and preview the removal workflow
            without guessing the backend contract.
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
        title="Announcement moderation is not available yet"
        items={[
          "List reported announcements for moderators.",
          "Open an announcement's details and related reports.",
          "Soft-remove an announcement with an auditable reason.",
        ]}
      >
        <p>
          Organizer announcement routes are owner-only, and there is no
          moderator announcement endpoint yet.
        </p>
      </BackendSupportNotice>

      <div className="admin-toolbar">
        <label className="admin-field">
          <span>Search announcements</span>
          <input
            type="search"
            placeholder="Announcement search is unavailable for moderators"
            disabled
          />
        </label>

        <label className="admin-field">
          <span>Lifecycle state</span>
          <select disabled defaultValue="unavailable">
            <option value="unavailable">Unavailable</option>
          </select>
        </label>

        <label className="admin-field">
          <span>Category</span>
          <select disabled defaultValue="unavailable">
            <option value="unavailable">Unavailable</option>
          </select>
        </label>
      </div>

      <DataTable
        columns={columns}
        rows={[]}
        getRowKey={(announcement) => announcement.id}
        caption="Reported announcements"
        emptyTitle="Announcement data is unavailable"
        emptyMessage="The backend does not expose a moderator announcement list yet."
        minWidth={980}
      />

      {previewOpen && (
        <ModerationActionModal
          kind="announcement"
          onClose={() => setPreviewOpen(false)}
        />
      )}
    </section>
  );
}

export default ModeratorAnnouncementReviewPage;
