import AdminPageHeader from "../../admin/components/AdminPageHeader";
import BackendSupportNotice from "../../admin/components/BackendSupportNotice";
import DataTable, {
  type DataTableColumn,
} from "../../admin/components/DataTable";
import Notice from "../../admin/components/Notice";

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
  return (
    <section className="admin-page">
      <AdminPageHeader
        eyebrow="Moderator workspace"
        title={
          <>
            Announcement <em>review</em>
          </>
        }
        description="Review announcements, their lifecycle and reported content, then take the appropriate moderation action."
      />

      <BackendSupportNotice
        title="Announcement review is not available yet"
        items={[
          "List announcements for moderators, including drafts and removed records.",
          "Search by title and filter by category, organization or lifecycle.",
          "Open an announcement's full details and related reports.",
          "Approve or publish an announcement through a moderation workflow.",
          "Reject an announcement with a mandatory reason.",
          "Remove or restore an announcement without deleting its history.",
        ]}
      >
        <p>
          Organizer announcement routes are owner-only and require the
          organizer role. Student browsing only returns currently published
          announcements. There is no moderator announcement route.
        </p>
        <p>
          The model uses a free-form <code>lifecycleState</code> plus{" "}
          <code>deletedAt</code> and <code>deletedByUserId</code> for soft
          removal, but it has no review-status, reviewer or decision-reason
          fields.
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

      <p className="admin-table-hint">
        These controls are disabled because the backend does not expose an
        announcement endpoint for moderators.
      </p>

      <DataTable
        columns={columns}
        rows={[]}
        getRowKey={(announcement) => announcement.id}
        caption="Announcement review queue"
        emptyTitle="Announcement data is unavailable"
        emptyMessage="The backend does not expose an announcement list that a moderator is authorized to read, so no announcements can be displayed."
        minWidth={980}
      />

      <Notice tone="info" title="Existing announcement lifecycle">
        <p>
          Organizers can create a draft, publish it, close it, withdraw it or
          soft-delete it through <code>/api/organizer/announcements</code>.
          Moderators cannot use those owner-scoped routes. Removed records keep
          their <code>deletedAt</code> and <code>deletedByUserId</code>, so the
          data model already supports a future soft-removal workflow.
        </p>
      </Notice>
    </section>
  );
}

export default ModeratorAnnouncementReviewPage;
