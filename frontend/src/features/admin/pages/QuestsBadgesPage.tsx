import { useLocation, useNavigate } from "react-router-dom";

import AdminPageHeader from "../components/AdminPageHeader";
import AdminTabs from "../components/AdminTabs";
import BackendSupportNotice from "../components/BackendSupportNotice";
import DataTable, { type DataTableColumn } from "../components/DataTable";
import Notice from "../components/Notice";

import "./admin-pages.css";

type QuestsTab = "quests" | "badges";

interface QuestRow {
  id: string;
  name: string;
  type: string;
  target: string;
  reward: string;
  badge: string;
  window: string;
  state: string;
}

interface BadgeRow {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  quests: string;
}

const QUEST_COLUMNS: DataTableColumn<QuestRow>[] = [
  {
    key: "name",
    header: "Quest name",
    render: (quest) => <span className="admin-table__primary">{quest.name}</span>,
  },
  {
    key: "type",
    header: "Quest type",
    render: (quest) => <span className="admin-table__secondary">{quest.type}</span>,
  },
  {
    key: "target",
    header: "Target value",
    render: (quest) => quest.target,
  },
  {
    key: "reward",
    header: "Reward points",
    render: (quest) => quest.reward,
  },
  {
    key: "badge",
    header: "Badge",
    render: (quest) => quest.badge,
  },
  {
    key: "window",
    header: "Availability window",
    render: (quest) => quest.window,
  },
  {
    key: "state",
    header: "Lifecycle",
    render: (quest) => <span className="admin-table__secondary">{quest.state}</span>,
  },
  {
    key: "actions",
    header: "Actions",
    render: () => (
      <button
        type="button"
        className="admin-button admin-button--small"
        disabled
        title="Quest management requires backend endpoints."
      >
        Manage
      </button>
    ),
  },
];

const BADGE_COLUMNS: DataTableColumn<BadgeRow>[] = [
  {
    key: "name",
    header: "Badge name",
    render: (badge) => <span className="admin-table__primary">{badge.name}</span>,
  },
  {
    key: "description",
    header: "Description",
    render: (badge) => (
      <span className="admin-table__secondary">{badge.description}</span>
    ),
  },
  {
    key: "image",
    header: "Image URL",
    render: (badge) => (
      <span className="admin-table__secondary" title={badge.imageUrl}>
        {badge.imageUrl}
      </span>
    ),
  },
  {
    key: "quests",
    header: "Associated quests",
    render: (badge) => badge.quests,
  },
  {
    key: "actions",
    header: "Actions",
    render: () => (
      <button
        type="button"
        className="admin-button admin-button--small"
        disabled
        title="Badge management requires backend endpoints."
      >
        Manage
      </button>
    ),
  },
];

function QuestsBadgesPage() {
  const location = useLocation();
  const navigate = useNavigate();

  const isPreview = location.pathname.startsWith("/preview");
  const basePath = isPreview ? "/preview/admin/quests" : "/admin/quests";
  const tab: QuestsTab = location.pathname.endsWith("/badges")
    ? "badges"
    : "quests";

  function changeTab(next: string) {
    const nextTab = next as QuestsTab;
    navigate(nextTab === "badges" ? `${basePath}/badges` : basePath);
  }

  return (
    <section className="admin-page">
      <AdminPageHeader
        title={
          tab === "badges" ? (
            <>
              Badge <em>management</em>
            </>
          ) : (
            <>
              Quest <em>management</em>
            </>
          )
        }
        description={
          tab === "badges"
            ? "Create the badges that quests can award and review which quests reference them."
            : "Create quests, assign optional badges, and control when students can participate."
        }
      />

      <AdminTabs
        tabs={[
          { id: "quests", label: "Quests" },
          { id: "badges", label: "Badges" },
        ]}
        active={tab}
        onChange={changeTab}
        label="Quest and badge sections"
      />

      {tab === "quests" ? (
        <>
          <BackendSupportNotice
            title="Quest management is not available yet"
            items={[
              "List, search and filter quests.",
              "Create or edit a quest.",
              "Assign or remove an optional badge.",
              "Activate, pause or close a quest.",
              "Read quest completion information.",
            ]}
          >
            <p>
              The database has <code>Quest</code> and{" "}
              <code>QuestCompletion</code> models, but the backend exposes no
              quest endpoints. No quest rows are shown because the frontend
              cannot retrieve them.
            </p>
          </BackendSupportNotice>

          <DataTable
            columns={QUEST_COLUMNS}
            rows={[]}
            getRowKey={(quest) => quest.id}
            caption="Quests"
            emptyTitle="Quest data is unavailable"
            emptyMessage="The backend does not expose a quests endpoint yet, so no quests can be displayed."
            minWidth={1000}
          />

          <Notice tone="info" title="Planned lifecycle derivation">
            <p>
              Once quest data is available, the UI will derive the lifecycle
              from existing fields: scheduled when the start date is in the
              future, active when enabled and within its window, paused when
              disabled, and closed after the end date. No separate status field
              is required.
            </p>
          </Notice>
        </>
      ) : (
        <>
          <BackendSupportNotice
            title="Badge management is not available yet"
            items={[
              "List and search badges.",
              "Create or edit a badge.",
              "View the quests associated with a badge.",
              "Remove a badge from a quest.",
            ]}
          >
            <p>
              The database has a <code>Badge</code> model, but the backend
              exposes no badge endpoints. No badge rows are shown because the
              frontend cannot retrieve them.
            </p>
          </BackendSupportNotice>

          <DataTable
            columns={BADGE_COLUMNS}
            rows={[]}
            getRowKey={(badge) => badge.id}
            caption="Badges"
            emptyTitle="Badge data is unavailable"
            emptyMessage="The backend does not expose a badges endpoint yet, so no badges can be displayed."
            minWidth={820}
          />
        </>
      )}
    </section>
  );
}

export default QuestsBadgesPage;
