import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import BadgeFormModal from "../components/BadgeFormModal";
import ConfirmDialog from "../components/ConfirmDialog";
import DataTable, { type DataTableColumn } from "../components/DataTable";
import { IdentityCell } from "../components/WorkspaceUI";
import AdminPageHeader from "../components/AdminPageHeader";
import AdminTabs from "../components/AdminTabs";
import Notice from "../components/Notice";
import QuestFormModal from "../components/QuestFormModal";
import {
  deleteAdminBadge,
  deleteAdminQuest,
  getAdminBadges,
  getAdminQuests,
  setAdminQuestEnabled,
  type AdminBadge,
  type AdminQuest,
  type QuestType,
} from "../../quests/api/quests.api";
import { formatAdminDate } from "../utils/formatAdminDate";
import "./admin-pages.css";

type QuestsTab = "quests" | "badges";

const TYPE_LABELS: Record<QuestType, string> = {
  outings_attended: "Attend completed outings",
  outings_hosted: "Host completed outings",
  reviews_written: "Write outing reviews",
  memories_shared: "Share Memories",
  comments_written: "Comment on Memories",
  interests_explored: "Attend distinct outing interests",
};

function formatWindow(quest: AdminQuest) {
  return `${formatAdminDate(quest.startAt)} → ${formatAdminDate(quest.endAt)}`;
}

function QuestsBadgesPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [quests, setQuests] = useState<AdminQuest[]>([]);
  const [badges, setBadges] = useState<AdminBadge[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyQuestId, setBusyQuestId] = useState<string | null>(null);
  const [questForm, setQuestForm] = useState<{ quest?: AdminQuest } | null>(null);
  const [badgeForm, setBadgeForm] = useState<{ badge?: AdminBadge } | null>(null);
  const [deleteQuestTarget, setDeleteQuestTarget] = useState<AdminQuest | null>(null);
  const [deleteBadgeTarget, setDeleteBadgeTarget] = useState<AdminBadge | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const tab: QuestsTab = location.pathname.endsWith("/badges") ? "badges" : "quests";
  const isPreview = location.pathname.startsWith("/preview");
  const basePath = isPreview ? "/preview/admin/quests" : "/admin/quests";

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      if (tab === "badges") {
        setBadges(await getAdminBadges());
      } else {
        const [nextQuests, nextBadges] = await Promise.all([
          getAdminQuests(),
          getAdminBadges(),
        ]);
        setQuests(nextQuests);
        setBadges(nextBadges);
      }
    } catch (caught) {
      setError(getApiError(caught).message);
    } finally {
      setIsLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    // Defer the first state update so the effect only schedules the fetch.
    queueMicrotask(() => void load());
  }, [load]);

  async function toggleQuest(quest: AdminQuest) {
    setBusyQuestId(quest.id);
    setError(null);
    try {
      await setAdminQuestEnabled(quest.id, !quest.isEnabled);
      setNotice(`${quest.name} is now ${quest.isEnabled ? "paused" : "enabled"}.`);
      await load();
    } catch (caught) {
      setError(getApiError(caught).message);
    } finally {
      setBusyQuestId(null);
    }
  }

  async function confirmDeleteQuest() {
    if (!deleteQuestTarget || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteAdminQuest(deleteQuestTarget.id);
      setNotice(`${deleteQuestTarget.name} deleted.`);
      setDeleteQuestTarget(null);
      await load();
    } catch (caught) {
      setDeleteError(getApiError(caught).message);
    } finally {
      setDeleting(false);
    }
  }

  async function confirmDeleteBadge() {
    if (!deleteBadgeTarget || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteAdminBadge(deleteBadgeTarget.id);
      setNotice(`${deleteBadgeTarget.name} deleted.`);
      setDeleteBadgeTarget(null);
      await load();
    } catch (caught) {
      setDeleteError(getApiError(caught).message);
    } finally {
      setDeleting(false);
    }
  }

  function changeTab(next: string) {
    navigate(next === "badges" ? `${basePath}/badges` : basePath);
  }

  const questColumns: DataTableColumn<AdminQuest>[] = [
    {
      key: "name",
      header: "Quest name",
      width: "24%",
      minWidth: 180,
      render: (quest) => (
        <IdentityCell
          name={quest.name}
          secondary={quest.description ?? undefined}
        />
      ),
    },
    {
      key: "type",
      header: "Quest type",
      width: "15%",
      minWidth: 120,
      render: (quest) => <span className="admin-table__secondary">{TYPE_LABELS[quest.questType] ?? `Legacy: ${quest.questType}`}</span>,
    },
    { key: "target", header: "Target", width: "8%", nowrap: true, render: (quest) => quest.targetValue },
    { key: "reward", header: "Reward points", width: "10%", nowrap: true, render: (quest) => quest.rewardPoints },
    { key: "badge", header: "Badge", width: "14%", minWidth: 120, render: (quest) => quest.badge?.name ?? "—" },
    { key: "window", header: "Availability window", width: "19%", minWidth: 170, render: formatWindow },
    {
      key: "state",
      header: "Lifecycle",
      width: "10%",
      nowrap: true,
      render: (quest) => (
        <span className="admin-table__secondary">
          {quest.state} · {quest.completionCount} completed
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      nowrap: true,
      render: (quest) => (
        <div className="admin-table__actions">
          <button
            type="button"
            className="admin-button admin-button--small"
            onClick={() => setQuestForm({ quest })}
          >
            Edit
          </button>
          <button
            type="button"
            className="admin-button admin-button--small"
            disabled={busyQuestId === quest.id}
            onClick={() => void toggleQuest(quest)}
          >
            {busyQuestId === quest.id ? "Saving…" : quest.isEnabled ? "Pause" : "Enable"}
          </button>
          <button
            type="button"
            className="admin-button admin-button--small admin-button--danger"
            onClick={() => {
              setDeleteError(null);
              setDeleteQuestTarget(quest);
            }}
          >
            Delete
          </button>
        </div>
      ),
    },
  ];

  const badgeColumns: DataTableColumn<AdminBadge>[] = [
    {
      key: "name",
      header: "Badge name",
      width: "19%",
      minWidth: 150,
      render: (badge) => (
        <IdentityCell name={badge.name} src={badge.imageUrl} />
      ),
    },
    {
      key: "description",
      header: "Description",
      width: "27%",
      minWidth: 190,
      render: (badge) => <span className="admin-table__secondary">{badge.description ?? "—"}</span>,
    },
    {
      key: "image",
      header: "Image URL",
      width: "26%",
      minWidth: 190,
      render: (badge) => (
        <span className="admin-table__secondary" title={badge.imageUrl ?? undefined}>
          {badge.imageUrl ?? "—"}
        </span>
      ),
    },
    { key: "quests", header: "Associated quests", width: "12%", nowrap: true, render: (badge) => badge.questCount },
    {
      key: "actions",
      header: "Actions",
      nowrap: true,
      render: (badge) => (
        <div className="admin-table__actions">
          <button
            type="button"
            className="admin-button admin-button--small"
            onClick={() => setBadgeForm({ badge })}
          >
            Edit
          </button>
          <button
            type="button"
            className="admin-button admin-button--small admin-button--danger"
            onClick={() => {
              setDeleteError(null);
              setDeleteBadgeTarget(badge);
            }}
          >
            Delete
          </button>
        </div>
      ),
    },
  ];

  return (
    <section className="admin-page workspace-page">
      <AdminPageHeader
        title={tab === "badges" ? <>Badge <em>management</em></> : <>Quest <em>management</em></>}
        actions={
          <button type="button" className="admin-button admin-button--primary"
            onClick={() => (tab === "badges" ? setBadgeForm({}) : setQuestForm({}))}>
            {tab === "badges" ? "New badge" : "New quest"}
          </button>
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

      {error && (
        <Notice tone="error" title="Couldn't load quest data">
          {error}{" "}
          <button type="button" className="admin-link-button" onClick={() => void load()}>
            Try again
          </button>
        </Notice>
      )}
      {notice && (
        <Notice tone="success" title="Saved">
          {notice}{" "}
          <button type="button" className="admin-link-button" onClick={() => setNotice(null)}>
            Dismiss
          </button>
        </Notice>
      )}

      {tab === "quests" ? (
        <DataTable
          columns={questColumns}
          rows={quests}
          getRowKey={(quest) => quest.id}
          isLoading={isLoading}
          caption="Quests"
          emptyTitle="No quests yet"
          emptyMessage="Create the first quest to start awarding progress."
          minWidth={1060}
        />
      ) : (
        <DataTable
          columns={badgeColumns}
          rows={badges}
          getRowKey={(badge) => badge.id}
          isLoading={isLoading}
          caption="Badges"
          emptyTitle="No badges yet"
          emptyMessage="Create a badge, then attach it to a quest."
          minWidth={980}
        />
      )}

      {questForm && (
        <QuestFormModal
          badges={badges}
          quest={questForm.quest}
          onClose={() => setQuestForm(null)}
          onCreated={() => {
            const wasEdit = Boolean(questForm.quest);
            setQuestForm(null);
            setNotice(wasEdit ? "Quest updated." : "Quest created.");
            void load();
          }}
        />
      )}
      {badgeForm && (
        <BadgeFormModal
          badge={badgeForm.badge}
          onClose={() => setBadgeForm(null)}
          onCreated={() => {
            const wasEdit = Boolean(badgeForm.badge);
            setBadgeForm(null);
            setNotice(wasEdit ? "Badge updated." : "Badge created.");
            void load();
          }}
        />
      )}
      {deleteQuestTarget && (
        <ConfirmDialog
          title={`Delete ${deleteQuestTarget.name}?`}
          confirmLabel="Delete quest"
          tone="danger"
          isBusy={deleting}
          error={deleteError}
          onClose={() => { if (!deleting) setDeleteQuestTarget(null); }}
          onConfirm={() => void confirmDeleteQuest()}
        >
          <p>
            This permanently deletes the quest definition. Quests with recorded
            student completions cannot be deleted; pause them instead.
          </p>
        </ConfirmDialog>
      )}
      {deleteBadgeTarget && (
        <ConfirmDialog
          title={`Delete ${deleteBadgeTarget.name}?`}
          confirmLabel="Delete badge"
          tone="danger"
          isBusy={deleting}
          error={deleteError}
          onClose={() => { if (!deleting) setDeleteBadgeTarget(null); }}
          onConfirm={() => void confirmDeleteBadge()}
        >
          <p>
            This permanently deletes the badge. Quests that referenced it stay
            in place without a badge.
          </p>
        </ConfirmDialog>
      )}
    </section>
  );
}

export default QuestsBadgesPage;
