import {
  Trophy,
  Award,
  Compass,
  Camera,
  MessagesSquare,
  Footprints,
  Star,
  Crown,
  Sparkles,
  Search,
  Pencil,
  Trash2,
} from "lucide-react";
import { TableStateBadge } from "../components/StatusBadge";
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

const questIcons = {
  outings_attended: Footprints,
  outings_hosted: Crown,
  reviews_written: Star,
  memories_shared: Camera,
  comments_written: MessagesSquare,
  interests_explored: Compass,
};

function QuestMark({ type }: { type: QuestType }) {
  const Icon = questIcons[type] ?? Trophy;
  return (
    <span className={`quest-mark quest-mark--${type}`}>
      <Icon size={22} />
    </span>
  );
}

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
  const [questForm, setQuestForm] = useState<{ quest?: AdminQuest } | null>(
    null,
  );
  const [badgeForm, setBadgeForm] = useState<{ badge?: AdminBadge } | null>(
    null,
  );
  const [deleteQuestTarget, setDeleteQuestTarget] = useState<AdminQuest | null>(
    null,
  );
  const [deleteBadgeTarget, setDeleteBadgeTarget] = useState<AdminBadge | null>(
    null,
  );
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const tab: QuestsTab = location.pathname.endsWith("/badges")
    ? "badges"
    : "quests";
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
      setNotice(
        `${quest.name} is now ${quest.isEnabled ? "paused" : "enabled"}.`,
      );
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
    setSearch("");
    setFilter("all");
    navigate(next === "badges" ? `${basePath}/badges` : basePath);
  }

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const matches = (text: string) =>
    text.toLowerCase().includes(search.toLowerCase().trim());
  const visibleQuests = quests
    .filter(
      (q) =>
        (filter === "all" || filter === q.state) &&
        matches([q.name, TYPE_LABELS[q.questType], q.badge?.name].join(" ")),
    )
    .sort(
      (a, b) =>
        a.questType.localeCompare(b.questType) || a.targetValue - b.targetValue,
    );
  const levels = new Map(
    quests.map((quest) => {
      const path = quests
        .filter((item) => item.questType === quest.questType)
        .sort((a, b) => a.targetValue - b.targetValue);
      return [
        quest.id,
        `Level ${path.findIndex((item) => item.id === quest.id) + 1} of ${path.length}`,
      ] as const;
    }),
  );
  const visibleBadges = badges.filter((b) =>
    matches([b.name, b.description].join(" ")),
  );
  const peak = Math.max(1, ...quests.map((q) => q.completionCount));

  const questColumns: DataTableColumn<AdminQuest>[] = [
    {
      key: "name",
      header: "Quest name",
      width: "34%",
      minWidth: 180,
      render: (quest) => (
        <IdentityCell
          name={quest.name}
          icon={<QuestMark type={quest.questType} />}
          secondary={`${levels.get(quest.id)} · ${TYPE_LABELS[quest.questType] ?? quest.questType} · Target ${quest.targetValue}`}
        />
      ),
    },
    {
      key: "description",
      header: "Description",
      detailOnly: true,
      render: (quest) => quest.description ?? "—",
    },
    {
      key: "badge",
      header: "Badge",
      render: (quest) =>
        quest.badge ? (
          <span className="quest-prize">
            <Award size={17} aria-hidden />
            {quest.badge.name}
          </span>
        ) : (
          "—"
        ),
    },
    {
      key: "reward",
      header: "Reward",
      width: "10%",
      nowrap: true,
      render: (quest) => (
        <strong className="ws-points">
          <Sparkles size={14} aria-hidden /> {quest.rewardPoints} pts
        </strong>
      ),
    },
    {
      key: "completions",
      header: "Completions",
      width: "16%",
      render: (quest) => (
        <span
          className="quest-count"
          title={`Most completions on any quest: ${peak}`}
        >
          {quest.completionCount}
          <span aria-hidden>
            <i style={{ width: `${(100 * quest.completionCount) / peak}%` }} />
          </span>
        </span>
      ),
    },
    {
      key: "window",
      header: "Availability window",
      detailOnly: true,
      render: formatWindow,
    },
    {
      key: "state",
      header: "Status",
      width: "10%",
      nowrap: true,
      render: (quest) => (
        <span className="admin-table__secondary">
          <TableStateBadge value={quest.state} />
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
            className="admin-button admin-button--small admin-table__edit"
            aria-label={`Edit ${quest.name}`}
            title={`Edit ${quest.name}`}
            onClick={() => setQuestForm({ quest })}
          >
            <Pencil size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="admin-button admin-button--small"
            disabled={busyQuestId === quest.id}
            onClick={() => void toggleQuest(quest)}
          >
            {busyQuestId === quest.id
              ? "Saving…"
              : quest.isEnabled
                ? "Pause"
                : "Enable"}
          </button>
          <button
            type="button"
            className="admin-button admin-button--small admin-button--danger admin-table__delete"
            aria-label={`Delete ${quest.name}`}
            title={`Delete ${quest.name}`}
            onClick={() => {
              setDeleteError(null);
              setDeleteQuestTarget(quest);
            }}
          >
            <Trash2 size={15} aria-hidden="true" />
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
        <IdentityCell
          name={badge.name}
          src={badge.imageUrl}
          icon={badge.imageUrl ? undefined : <Award size={21} />}
        />
      ),
    },
    {
      key: "description",
      header: "Description",
      detailOnly: true,
      render: (badge) => (
        <span className="admin-table__secondary">
          {badge.description ?? "—"}
        </span>
      ),
    },
    {
      key: "image",
      header: "Image URL",
      detailOnly: true,
      render: (badge) => (
        <span
          className="admin-table__secondary"
          title={badge.imageUrl ?? undefined}
        >
          {badge.imageUrl ?? "—"}
        </span>
      ),
    },
    {
      key: "quests",
      header: "Associated quests",
      width: "12%",
      nowrap: true,
      render: (badge) => badge.questCount,
    },
    {
      key: "actions",
      header: "Actions",
      nowrap: true,
      render: (badge) => (
        <div className="admin-table__actions">
          <button
            type="button"
            className="admin-button admin-button--small admin-table__edit"
            aria-label={`Edit ${badge.name}`}
            title={`Edit ${badge.name}`}
            onClick={() => setBadgeForm({ badge })}
          >
            <Pencil size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="admin-button admin-button--small admin-button--danger admin-table__delete"
            aria-label={`Delete ${badge.name}`}
            title={`Delete ${badge.name}`}
            onClick={() => {
              setDeleteError(null);
              setDeleteBadgeTarget(badge);
            }}
          >
            <Trash2 size={15} aria-hidden="true" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <section className="admin-page workspace-page">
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
        actions={
          <button
            type="button"
            className="admin-button admin-button--primary"
            onClick={() =>
              tab === "badges" ? setBadgeForm({}) : setQuestForm({})
            }
          >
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
          <button
            type="button"
            className="admin-link-button"
            onClick={() => void load()}
          >
            Try again
          </button>
        </Notice>
      )}
      {notice && (
        <Notice tone="success" title="Saved">
          {notice}{" "}
          <button
            type="button"
            className="admin-link-button"
            onClick={() => setNotice(null)}
          >
            Dismiss
          </button>
        </Notice>
      )}

      <div className="quest-tools">
        {tab === "quests" && (
          <div
            className="quest-filters"
            role="group"
            aria-label="Filter quests by status"
          >
            {["all", "active", "paused", "scheduled", "ended"].map((state) => {
              const count =
                state === "all"
                  ? quests.length
                  : quests.filter((q) => q.state === state).length;
              if (!count && filter !== state && state !== "all") return null;
              return (
                <button
                  type="button"
                  key={state}
                  aria-pressed={filter === state}
                  onClick={() => setFilter(state)}
                >
                  {state === "all"
                    ? "All quests"
                    : state[0].toUpperCase() + state.slice(1)}{" "}
                  <b>{count}</b>
                </button>
              );
            })}
          </div>
        )}
        <label className="quest-search">
          <Search size={16} aria-hidden />
          <input
            type="search"
            aria-label={`Search ${tab}`}
            placeholder={`Search ${tab}…`}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
      </div>
      {tab === "quests" ? (
        <DataTable
          columns={questColumns}
          rows={visibleQuests}
          getRowKey={(quest) => quest.id}
          isLoading={isLoading}
          caption="Quests"
          emptyTitle={quests.length ? "No matching quests" : "No quests yet"}
          emptyMessage={
            quests.length
              ? "Try a different name or status."
              : "Create the first quest to start awarding progress."
          }
        />
      ) : (
        <DataTable
          columns={badgeColumns}
          rows={visibleBadges}
          getRowKey={(badge) => badge.id}
          isLoading={isLoading}
          caption="Badges"
          emptyTitle={badges.length ? "No matching badges" : "No badges yet"}
          emptyMessage="Create a badge, then attach it to a quest."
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
          onClose={() => {
            if (!deleting) setDeleteQuestTarget(null);
          }}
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
          onClose={() => {
            if (!deleting) setDeleteBadgeTarget(null);
          }}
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
