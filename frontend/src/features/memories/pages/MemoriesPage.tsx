import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import {
  CalendarHeart,
  Camera,
  Check,
  Heart,
  ImagePlus,
  MessageCircle,
  Pencil,
  Plus,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";

import StudentPageShell from "../../student-home/components/StudentPageShell";
import Toast from "../../../shared/components/Toast";
import { MemoryCardSkeleton } from "../../../shared/components/Skeleton";
import { useAuth } from "../../auth/hooks/useAuth";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import { getInitials } from "../../../shared/utils/initials";
import {
  addMemoryComment,
  createMemory,
  deleteMemory,
  deleteMemoryComment,
  updateMemoryComment,
  getOutingMemories,
  setMemoryReaction,
  updateMemory as updateMemoryRequest,
  type MemoryItem,
} from "../api/memories.api";
import {
  getOutingHistory,
  uploadOutingImage,
} from "../../outings/services/outingService";
import type { HistoryOutingItem } from "../../outings/types/outing.types";
import { formatOutingDateTime } from "../../outings/utils/outingFormatters";
import "./memories.css";

interface FeedItem {
  memory: MemoryItem;
  outing: HistoryOutingItem;
}

interface FeedState {
  key: string;
  feed: FeedItem[];
  outings: HistoryOutingItem[];
  failedOutings: number;
  error: string | null;
}

type FeedFilter = "all" | "mine";
type ToastState = { label?: string; message: string } | null;

const MAX_HISTORY_PAGES = 10;
const MEMORY_CONCURRENCY = 5;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const ALLOWED_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

const feedKey = (outingId: string, memoryId: string) =>
  `${outingId}:${memoryId}`;

function canAddMemory(outing: HistoryOutingItem): boolean {
  if (outing.myRole === "host") return true;
  return (
    outing.joinStatus === "accepted" && outing.attendanceStatus === "attended"
  );
}

function avatarTone(value: string): number {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 33 + value.charCodeAt(index)) >>> 0;
  }
  return hash % 5;
}

function formatRelativeTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";

  const diffMs = Date.now() - date.getTime();
  if (diffMs < 60_000) return "Just now";

  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;

  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: date.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
  });
}

async function loadCampusMemories(): Promise<{
  feed: FeedItem[];
  outings: HistoryOutingItem[];
  failedOutings: number;
}> {
  const outings: HistoryOutingItem[] = [];
  let page = 1;
  let totalPages: number;

  do {
    const response = await getOutingHistory(page);
    outings.push(...response.outings);
    totalPages = response.pagination.totalPages;
    page += 1;
  } while (page <= Math.min(totalPages, MAX_HISTORY_PAGES));

  const collected: FeedItem[] = [];
  let cursor = 0;
  let failedOutings = 0;

  async function worker() {
    while (cursor < outings.length) {
      const current = outings[cursor];
      cursor += 1;
      try {
        const memories = await getOutingMemories(current.id);
        for (const memory of memories) {
          collected.push({ memory, outing: current });
        }
      } catch {
        failedOutings += 1;
      }
    }
  }

  const workers = Math.min(MEMORY_CONCURRENCY, Math.max(outings.length, 1));
  await Promise.all(Array.from({ length: workers }, () => worker()));

  collected.sort(
    (left, right) =>
      new Date(right.memory.createdAt).getTime() -
      new Date(left.memory.createdAt).getTime(),
  );

  return { feed: collected, outings, failedOutings };
}

function MemoriesPage() {
  const { user, isLoading: authLoading } = useAuth();
  const canLoad =
    !authLoading && Boolean(user && user.role === "student" && user.emailVerified);

  const [retryCount, setRetryCount] = useState(0);
  const [filter, setFilter] = useState<FeedFilter>("all");
  const [toast, setToast] = useState<ToastState>(null);
  const [busyLikes, setBusyLikes] = useState<Record<string, boolean>>({});
  const [pulseId, setPulseId] = useState<string | null>(null);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [busyComments, setBusyComments] = useState<Record<string, boolean>>({});
  const [confirmMemoryKey, setConfirmMemoryKey] = useState<string | null>(null);
  const [deletingMemoryKey, setDeletingMemoryKey] = useState<string | null>(null);
  const [confirmCommentKey, setConfirmCommentKey] = useState<string | null>(null);
  const [editingCommentKey, setEditingCommentKey] = useState<string | null>(null);
  const [commentEditDraft, setCommentEditDraft] = useState("");
  const [savingComment, setSavingComment] = useState(false);
  const [deletingCommentKey, setDeletingCommentKey] = useState<string | null>(null);
  const [editingMemoryKey, setEditingMemoryKey] = useState<string | null>(null);
  const [editNote, setEditNote] = useState("");
  const [editPhoto, setEditPhoto] = useState<File | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [editSaving, setEditSaving] = useState(false);

  const [composerOpen, setComposerOpen] = useState(false);
  const [selectedOutingId, setSelectedOutingId] = useState("");
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const fetchKey = `memories|${retryCount}`;
  const [state, setState] = useState<FeedState>({
    key: "",
    feed: [],
    outings: [],
    failedOutings: 0,
    error: null,
  });

  useEffect(() => {
    if (!canLoad) return;
    let cancelled = false;

    loadCampusMemories()
      .then((result) => {
        if (cancelled) return;
        setState({ key: fetchKey, ...result, error: null });
      })
      .catch((error) => {
        if (cancelled) return;
        setState({
          key: fetchKey,
          feed: [],
          outings: [],
          failedOutings: 0,
          error: getApiError(error).message,
        });
      });

    return () => {
      cancelled = true;
    };
  }, [canLoad, retryCount, fetchKey]);

  const isLoading = authLoading || (canLoad && state.key !== fetchKey);

  const eligibleOutings = useMemo(
    () => state.outings.filter(canAddMemory),
    [state.outings],
  );

  const mineCount = state.feed.filter(
    (item) =>
      item.memory.author.id !== null && item.memory.author.id === user?.id,
  ).length;

  const visibleFeed = state.feed.filter(
    (item) =>
      filter === "all" ||
      (item.memory.author.id !== null && item.memory.author.id === user?.id),
  );

  const outingCount = new Set(state.feed.map((item) => item.outing.id)).size;

  const updateMemory = (
    key: string,
    updater: (memory: MemoryItem) => MemoryItem,
  ) => {
    setState((previous) => ({
      ...previous,
      feed: previous.feed.map((item) =>
        feedKey(item.outing.id, item.memory.id) === key
          ? { ...item, memory: updater(item.memory) }
          : item,
      ),
    }));
  };

  const handleReaction = async (item: FeedItem) => {
    const key = feedKey(item.outing.id, item.memory.id);
    if (busyLikes[key]) return;
    const wasLiked = item.memory.hasReacted;

    setBusyLikes((previous) => ({ ...previous, [key]: true }));
    try {
      const result = await setMemoryReaction(
        item.outing.id,
        item.memory.id,
        !wasLiked,
      );
      updateMemory(key, (memory) => ({
        ...memory,
        reactionCount: result.reactionCount,
        hasReacted: result.hasReacted,
      }));
      if (!wasLiked) {
        setPulseId(key);
        window.setTimeout(() => {
          setPulseId((current) => (current === key ? null : current));
        }, 500);
      }
    } catch (error) {
      setToast({
        label: "Couldn't send love",
        message: getApiError(error).message,
      });
    } finally {
      setBusyLikes((previous) => ({ ...previous, [key]: false }));
    }
  };

  const handleComment = async (item: FeedItem) => {
    const key = feedKey(item.outing.id, item.memory.id);
    const content = (commentDrafts[key] ?? "").trim();
    if (!content || busyComments[key]) return;

    setBusyComments((previous) => ({ ...previous, [key]: true }));
    try {
      const comment = await addMemoryComment(
        item.outing.id,
        item.memory.id,
        content,
      );
      updateMemory(key, (memory) => ({
        ...memory,
        comments: [...memory.comments, comment],
      }));
      setCommentDrafts((previous) => ({ ...previous, [key]: "" }));
    } catch (error) {
      setToast({
        label: "Comment not posted",
        message: getApiError(error).message,
      });
    } finally {
      setBusyComments((previous) => ({ ...previous, [key]: false }));
    }
  };

  const handleDeleteMemory = async (item: FeedItem) => {
    const key = feedKey(item.outing.id, item.memory.id);
    if (deletingMemoryKey) return;

    setDeletingMemoryKey(key);
    try {
      await deleteMemory(item.outing.id, item.memory.id);
      setState((previous) => ({
        ...previous,
        feed: previous.feed.filter(
          (entry) => feedKey(entry.outing.id, entry.memory.id) !== key,
        ),
      }));
      setConfirmMemoryKey((current) => (current === key ? null : current));
      setToast({
        label: "Memory deleted",
        message: "Your memory was removed from the wall.",
      });
    } catch (error) {
      setToast({
        label: "Couldn't delete memory",
        message: getApiError(error).message,
      });
    } finally {
      setDeletingMemoryKey(null);
    }
  };

  const startEditMemory = (item: FeedItem) => {
    setConfirmMemoryKey(null);
    setEditingMemoryKey(feedKey(item.outing.id, item.memory.id));
    setEditNote(item.memory.note ?? "");
    setEditPhoto(null);
    setEditError(null);
  };

  const cancelEditMemory = () => {
    if (editSaving) return;
    setEditingMemoryKey(null);
    setEditPhoto(null);
    setEditError(null);
  };

  const handleEditPhotoChange = (file: File | null) => {
    setEditError(null);
    if (!file) {
      setEditPhoto(null);
      return;
    }
    if (!ALLOWED_PHOTO_TYPES.includes(file.type)) {
      setEditError("Use a JPEG, PNG or WebP photo.");
      setEditPhoto(null);
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setEditError("That photo is over 5 MB. Pick a smaller one.");
      setEditPhoto(null);
      return;
    }
    setEditPhoto(file);
  };

  const handleSaveMemoryEdit = async (item: FeedItem) => {
    const key = feedKey(item.outing.id, item.memory.id);
    if (editSaving) return;
    const trimmed = editNote.trim();
    if (!trimmed && !editPhoto && !item.memory.photoUrl) {
      setEditError("Add a note or a photo.");
      return;
    }
    setEditSaving(true);
    setEditError(null);
    try {
      let photoUrl = item.memory.photoUrl;
      if (editPhoto) {
        photoUrl = await uploadOutingImage(editPhoto);
      }
      const updated = await updateMemoryRequest(item.outing.id, item.memory.id, {
        note: trimmed || null,
        photoUrl: photoUrl ?? null,
      });
      updateMemory(key, () => updated);
      setEditingMemoryKey(null);
      setEditNote("");
      setEditPhoto(null);
      setEditError(null);
      setToast({
        label: "Memory updated",
        message: "Your changes were saved to the memory wall.",
      });
    } catch (error) {
      setEditError(getApiError(error).message);
    } finally {
      setEditSaving(false);
    }
  };

  const handleDeleteComment = async (item: FeedItem, commentId: string) => {
    const memoryKey = feedKey(item.outing.id, item.memory.id);
    const commentKey = `${memoryKey}:${commentId}`;
    if (deletingCommentKey) return;

    setDeletingCommentKey(commentKey);
    try {
      await deleteMemoryComment(item.outing.id, item.memory.id, commentId);
      updateMemory(memoryKey, (memory) => ({
        ...memory,
        comments: memory.comments.filter((comment) => comment.id !== commentId),
      }));
      setConfirmCommentKey((current) =>
        current === commentKey ? null : current,
      );
      setToast({
        label: "Comment deleted",
        message: "Your comment was removed.",
      });
    } catch (error) {
      setToast({
        label: "Couldn't delete comment",
        message: getApiError(error).message,
      });
    } finally {
      setDeletingCommentKey(null);
    }
  };

  const handleSaveComment = async (item: FeedItem, commentId: string) => {
    const content = commentEditDraft.trim();
    if (!content || savingComment) return;
    setSavingComment(true);
    try {
      const updated = await updateMemoryComment(item.outing.id, item.memory.id, commentId, content);
      updateMemory(feedKey(item.outing.id, item.memory.id), (memory) => ({
        ...memory, comments: memory.comments.map((comment) => comment.id === commentId ? { ...comment, content: updated.content } : comment),
      }));
      setEditingCommentKey(null);
    } catch (error) {
      setToast({ label: "Couldn't edit comment", message: getApiError(error).message });
    } finally {
      setSavingComment(false);
    }
  };

  const openComposer = () => {
    setFormError(null);
    if (!selectedOutingId && eligibleOutings[0]) {
      setSelectedOutingId(eligibleOutings[0].id);
    }
    setComposerOpen(true);
  };

  const closeComposer = () => {
    if (submitting) return;
    setComposerOpen(false);
    setFormError(null);
  };

  useEffect(() => {
    if (!composerOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !submitting) {
        setComposerOpen(false);
        setFormError(null);
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [composerOpen, submitting]);

  const handlePhotoChange = (file: File | null) => {
    setFormError(null);
    if (!file) {
      setPhoto(null);
      return;
    }
    if (!ALLOWED_PHOTO_TYPES.includes(file.type)) {
      setFormError("Use a JPEG, PNG or WebP photo.");
      setPhoto(null);
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setFormError("That photo is over 5 MB. Pick a smaller one.");
      setPhoto(null);
      return;
    }
    setPhoto(file);
  };

  const handleShare = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedNote = note.trim();
    const outing = eligibleOutings.find((item) => item.id === selectedOutingId);

    if (!outing) {
      setFormError("Pick a completed outing you hosted or attended.");
      return;
    }
    if (!trimmedNote && !photo) {
      setFormError("Add a few words or a photo — or both!");
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      let photoUrl: string | undefined;
      if (photo) {
        photoUrl = await uploadOutingImage(photo);
      }
      const memory = await createMemory(outing.id, {
        ...(trimmedNote ? { note: trimmedNote } : {}),
        ...(photoUrl ? { photoUrl } : {}),
      });
      setState((previous) => ({
        ...previous,
        feed: [{ memory, outing }, ...previous.feed],
      }));
      setFilter("all");
      setNote("");
      setPhoto(null);
      setComposerOpen(false);
      setToast({
        label: "Memory shared",
        message: "Your moment is now on the memory wall.",
      });
    } catch (error) {
      setFormError(getApiError(error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <StudentPageShell className="mem-page">
      <section className="sp-hero mem-hero">
        <span className="sp-hero__sun" aria-hidden="true" />
        <div className="mem-hero__copy">
          <span className="sp-eyebrow">
            <Sparkles size={13} aria-hidden="true" />
            Memory lane
          </span>
          <h1 className="sp-title">
            Moments worth
            <br />
            <em>keeping forever.</em>
          </h1>
          <p className="sp-subtitle">
            The photos, the silly notes and the people from your outings — all
            pinned to one very happy wall. Leave some love and a comment while
            you&apos;re here.
          </p>

          <div className="mem-hero__actions">
            <button
              type="button"
              className="sp-button sp-button--primary"
              onClick={() =>
                composerOpen ? closeComposer() : openComposer()
              }
              aria-expanded={composerOpen}
            >
              {composerOpen ? (
                <>
                  <X size={16} aria-hidden="true" /> Close composer
                </>
              ) : (
                <>
                  <Plus size={16} aria-hidden="true" /> Share a memory
                </>
              )}
            </button>
            <Link
              to="/student/outings"
              className="sp-button sp-button--ghost"
            >
              My outings
            </Link>
          </div>

          {!isLoading && !state.error ? (
            <div className="mem-hero__stats">
              <span className="sp-pill">
                <span className="sp-dot" /> {state.feed.length}{" "}
                {state.feed.length === 1 ? "memory" : "memories"}
              </span>
              <span className="sp-pill">
                <CalendarHeart size={12} aria-hidden="true" /> {outingCount}{" "}
                {outingCount === 1 ? "outing" : "outings"}
              </span>
              <span className="sp-pill">
                <Heart size={12} aria-hidden="true" /> {mineCount} yours
              </span>
            </div>
          ) : null}
        </div>

        <div className="mem-hero__stack" aria-hidden="true">
          <div className="mem-polaroid mem-polaroid--one">
            <span>🎡</span>
            <em>best night</em>
          </div>
          <div className="mem-polaroid mem-polaroid--two">
            <span>☕</span>
            <em>coffee run</em>
          </div>
          <div className="mem-polaroid mem-polaroid--three">
            <span>📸</span>
            <em>us!</em>
          </div>
        </div>
      </section>

      <div className="mem-toolbar">
        <div className="sp-tabs" role="tablist" aria-label="Memory filter">
          <button
            type="button"
            role="tab"
            aria-selected={filter === "all"}
            className={`sp-tab ${filter === "all" ? "is-active" : ""}`}
            onClick={() => setFilter("all")}
          >
            All memories
            <span className="sp-tab__count">{state.feed.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === "mine"}
            className={`sp-tab ${filter === "mine" ? "is-active" : ""}`}
            onClick={() => setFilter("mine")}
          >
            Mine
            <span className="sp-tab__count">{mineCount}</span>
          </button>
        </div>
        {!isLoading && state.failedOutings > 0 ? (
          <span className="mem-load-note">
            {state.failedOutings === 1
              ? "1 outing's memories couldn't load."
              : `${state.failedOutings} outings' memories couldn't load.`}{" "}
            <button
              type="button"
              className="sp-text-button"
              onClick={() => setRetryCount((count) => count + 1)}
            >
              Retry
            </button>
          </span>
        ) : null}
      </div>

      {isLoading ? (
        <div className="mem-feed" role="status" aria-label="Loading memories">
          {[0, 1].map((index) => (
            <MemoryCardSkeleton key={index} />
          ))}
        </div>
      ) : state.error ? (
        <div className="sp-state sp-state--error" role="alert">
          <span className="sp-state__emoji" aria-hidden="true">
            📷
          </span>
          <strong>Memory lane is a little foggy</strong>
          <span>{state.error}</span>
          <button
            type="button"
            className="sp-button sp-button--primary"
            onClick={() => setRetryCount((count) => count + 1)}
          >
            Try again
          </button>
        </div>
      ) : visibleFeed.length === 0 ? (
        <div className="sp-state">
          <span className="sp-state__emoji" aria-hidden="true">
            {filter === "mine" ? "✍️" : "🧺"}
          </span>
          <strong>
            {filter === "mine" ? "You haven't shared a memory yet" : "The wall is waiting for its first memory"}
          </strong>
          <span>
            {filter === "mine"
              ? "Post a note or a photo from one of your completed outings and it will show up right here."
              : "Once you host or attend a completed outing, add a note or a photo and it will be pinned here."}
          </span>
          {filter === "mine" ? (
            <button
              type="button"
              className="sp-button sp-button--ghost"
              onClick={() => setFilter("all")}
            >
              See all memories
            </button>
          ) : null}
          <button
            type="button"
            className="sp-button sp-button--primary"
            onClick={openComposer}
          >
            <Plus size={15} aria-hidden="true" /> Share a memory
          </button>
        </div>
      ) : (
        <div className="mem-feed">
          {visibleFeed.map((item) => {
            const { memory, outing } = item;
            const key = feedKey(outing.id, memory.id);
            const liked = memory.hasReacted;
            const likeBusy = Boolean(busyLikes[key]);
            const commentBusy = Boolean(busyComments[key]);
            const draft = commentDrafts[key] ?? "";
            const authorId = memory.author.id;
            const authorTone = avatarTone(authorId ?? memory.author.fullName);
            const isOwnMemory = authorId !== null && authorId === user?.id;
            const isConfirmingMemory = confirmMemoryKey === key;
            const isDeletingMemory = deletingMemoryKey === key;
            const isEditingMemory = editingMemoryKey === key;

            return (
              <article
                key={key}
                className={`mem-card mem-card--post ${memory.photoUrl ? "mem-card--photo" : "mem-card--note"}`}
              >
                <div className="mem-card__body">
                  <header className="mem-card__head">
                    <div className="mem-author">
                      {authorId ? (
                        <Link
                          to={`/student/profiles/${authorId}`}
                          className={`mem-avatar mem-avatar--${authorTone}`}
                          aria-label={`View ${memory.author.fullName}'s profile`}
                        >
                          {memory.author.profilePhotoUrl ? (
                            <img src={memory.author.profilePhotoUrl} alt="" />
                          ) : (
                            getInitials(memory.author.fullName, "ST")
                          )}
                        </Link>
                      ) : (
                        <span className={`mem-avatar mem-avatar--${authorTone}`}>
                          {memory.author.profilePhotoUrl ? (
                            <img src={memory.author.profilePhotoUrl} alt="" />
                          ) : (
                            getInitials(memory.author.fullName, "?")
                          )}
                        </span>
                      )}
                      <div className="mem-author__copy">
                        <strong>{memory.author.fullName}</strong>
                        <span>{formatRelativeTime(memory.createdAt)}</span>
                      </div>
                    </div>
                    <div className="mem-card__head-right">
                      <Link
                        to={`/student/outings/${outing.id}`}
                        className="mem-outing-chip"
                      >
                        <CalendarHeart size={14} aria-hidden="true" />
                        <span>{outing.title}</span>
                      </Link>
                      {isOwnMemory ? (
                        <>
                          <button
                            type="button"
                            className="mem-icon-edit"
                            onClick={() =>
                              isEditingMemory
                                ? cancelEditMemory()
                                : startEditMemory(item)
                            }
                            disabled={isDeletingMemory || editSaving}
                            aria-label="Edit memory"
                            aria-expanded={isEditingMemory}
                          >
                            <Pencil size={14} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="mem-icon-delete"
                            onClick={() =>
                              setConfirmMemoryKey(isConfirmingMemory ? null : key)
                            }
                            disabled={isDeletingMemory || editSaving}
                            aria-label="Delete memory"
                            aria-expanded={isConfirmingMemory}
                          >
                            <Trash2 size={15} aria-hidden="true" />
                          </button>
                        </>
                      ) : null}
                    </div>
                  </header>

                  {isOwnMemory && isConfirmingMemory ? (
                    <div className="mem-delete-confirm" role="alert">
                      <span>Delete this memory permanently?</span>
                      <div className="mem-delete-confirm__actions">
                        <button
                          type="button"
                          className="mem-delete-confirm__btn mem-delete-confirm__btn--danger"
                          disabled={isDeletingMemory}
                          onClick={() => void handleDeleteMemory(item)}
                        >
                          {isDeletingMemory ? "Deleting…" : "Delete"}
                        </button>
                        <button
                          type="button"
                          className="mem-delete-confirm__btn"
                          disabled={isDeletingMemory}
                          onClick={() => setConfirmMemoryKey(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : null}

                  {isOwnMemory && isEditingMemory ? (
                    <form
                      className="mem-edit-form"
                      onSubmit={(event) => {
                        event.preventDefault();
                        void handleSaveMemoryEdit(item);
                      }}
                    >
                      <label className="mem-field">
                        <span>Edit note</span>
                        <textarea
                          value={editNote}
                          onChange={(event) => setEditNote(event.target.value)}
                          rows={3}
                          maxLength={2000}
                          disabled={editSaving}
                          placeholder="The little things, the big laughs, the best bite…"
                        />
                        <small>{editNote.length}/2000</small>
                      </label>

                      <div className="mem-field">
                        <span>
                          {memory.photoUrl
                            ? "Replace photo (optional)"
                            : "Add a photo (optional)"}
                        </span>
                        <label className="mem-upload">
                          <ImagePlus size={18} aria-hidden="true" />
                          <span>
                            {editPhoto
                              ? editPhoto.name
                              : memory.photoUrl
                                ? "Keep the current photo or choose a new one"
                                : "Choose a JPEG, PNG or WebP up to 5 MB"}
                          </span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            disabled={editSaving}
                            onChange={(event) =>
                              handleEditPhotoChange(
                                event.target.files?.[0] ?? null,
                              )
                            }
                          />
                        </label>
                      </div>

                      {editError ? (
                        <p className="mem-form-error" role="alert">
                          {editError}
                        </p>
                      ) : null}

                      <div className="mem-composer__actions">
                        <button
                          type="button"
                          className="sp-button sp-button--ghost"
                          onClick={cancelEditMemory}
                          disabled={editSaving}
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="sp-button sp-button--primary"
                          disabled={editSaving}
                        >
                          {editSaving ? (
                            <>
                              <span className="sp-spinner" aria-hidden="true" />
                              Saving…
                            </>
                          ) : (
                            "Save changes"
                          )}
                        </button>
                      </div>
                    </form>
                  ) : memory.note ? (
                    <p className="mem-card__note">{memory.note}</p>
                  ) : null}
                </div>

                {memory.photoUrl ? (
                  <div className="mem-card__photo">
                    <img
                      src={memory.photoUrl}
                      alt={
                        memory.note
                          ? `Memory from ${outing.title}`
                          : `Photo from ${outing.title}`
                      }
                      loading="lazy"
                    />
                  </div>
                ) : null}

                <div className="mem-card__body mem-card__body--footer">
                  <div className="mem-card__actions">
                    <button
                      type="button"
                      className={`mem-like ${liked ? "is-liked" : ""} ${
                        pulseId === key ? "is-pulsing" : ""
                      }`}
                      onClick={() => void handleReaction(item)}
                      disabled={likeBusy}
                      aria-pressed={liked}
                      aria-label={
                        liked
                          ? `Remove your love from ${memory.author.fullName}'s memory`
                          : `Send love to ${memory.author.fullName}'s memory`
                      }
                    >
                      <Heart
                        size={17}
                        fill={liked ? "currentColor" : "none"}
                        aria-hidden="true"
                      />
                      <span>{liked ? "Loved" : "Send love"}</span>
                      <strong>{memory.reactionCount}</strong>
                    </button>

                    <span className="mem-comment-count">
                      <MessageCircle size={15} aria-hidden="true" />
                      {memory.comments.length}
                    </span>
                  </div>

                  {memory.comments.length > 0 ? (
                    <ul className="mem-comments" aria-label="Comments">
                      {memory.comments.map((comment) => {
                        const commentKey = `${key}:${comment.id}`;
                        const isOwnComment =
                          comment.author.id !== null &&
                          comment.author.id === user?.id;
                        const isConfirmingComment =
                          confirmCommentKey === commentKey;
                        const isDeletingComment =
                          deletingCommentKey === commentKey;

                        return (
                          <li key={comment.id} className="mem-comment">
                            <span
                              className={`mem-avatar mem-avatar--sm mem-avatar--${avatarTone(
                                comment.author.id ?? comment.author.fullName,
                              )}`}
                              aria-hidden="true"
                            >
                              {comment.author.profilePhotoUrl ? (
                                <img src={comment.author.profilePhotoUrl} alt="" />
                              ) : (
                                getInitials(comment.author.fullName, "?")
                              )}
                            </span>
                            <div className="mem-comment__bubble">
                              <div className="mem-comment__meta">
                                <strong>{comment.author.fullName}</strong>
                                <div className="mem-comment__right">
                                  <time dateTime={comment.createdAt}>
                                    {formatRelativeTime(comment.createdAt)}
                                  </time>
                                  {isOwnComment ? (
                                    isConfirmingComment ? (
                                      <span className="mem-comment__confirm">
                                        <button
                                          type="button"
                                          className="mem-comment__confirm-btn mem-comment__confirm-btn--danger"
                                          disabled={isDeletingComment}
                                          onClick={() =>
                                            void handleDeleteComment(
                                              item,
                                              comment.id,
                                            )
                                          }
                                        >
                                          {isDeletingComment ? "…" : "Delete"}
                                        </button>
                                        <button
                                          type="button"
                                          className="mem-comment__confirm-btn"
                                          disabled={isDeletingComment}
                                          onClick={() =>
                                            setConfirmCommentKey(null)
                                          }
                                        >
                                          Cancel
                                        </button>
                                      </span>
                                     ) : (
                                       <>
                                       <button type="button" className="mem-comment__delete"
                                         disabled={savingComment} aria-label="Edit comment" title="Edit comment"
                                         onClick={() => { setEditingCommentKey(commentKey); setCommentEditDraft(comment.content); setConfirmCommentKey(null); }}>
                                         <Pencil size={12} aria-hidden="true" />
                                       </button>
                                       <button
                                        type="button"
                                        className="mem-comment__delete"
                                        disabled={Boolean(deletingCommentKey)}
                                        onClick={() =>
                                          setConfirmCommentKey(commentKey)
                                        }
                                        aria-label="Delete comment"
                                      >
                                        <Trash2 size={12} aria-hidden="true" />
                                       </button>
                                       </>
                                     )
                                  ) : null}
                                </div>
                              </div>
                               {editingCommentKey === commentKey ? (
                                 <form className="mem-comment-edit" onSubmit={(event) => { event.preventDefault(); void handleSaveComment(item, comment.id); }}>
                                   <input aria-label="Edit comment" value={commentEditDraft} maxLength={2000}
                                     onChange={(event) => setCommentEditDraft(event.target.value)} disabled={savingComment} />
                                   <button type="submit" aria-label="Save comment" title="Save comment" disabled={savingComment || !commentEditDraft.trim()}><Check size={14} aria-hidden="true" /></button>
                                   <button type="button" aria-label="Cancel editing" title="Cancel editing" disabled={savingComment} onClick={() => setEditingCommentKey(null)}><X size={14} aria-hidden="true" /></button>
                                 </form>
                               ) : <p>{comment.content}</p>}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  ) : null}

                  <form
                    className="mem-comment-form"
                    onSubmit={(event) => {
                      event.preventDefault();
                      void handleComment(item);
                    }}
                  >
                    {/* <label className="sr-only" htmlFor={`comment-${key}`}>
                      Add a comment
                    </label> */}
                    <input
                      id={`comment-${key}`}
                      type="text"
                      value={draft}
                      maxLength={2000}
                      onChange={(event) =>
                        setCommentDrafts((previous) => ({
                          ...previous,
                          [key]: event.target.value,
                        }))
                      }
                      placeholder="Add a kind comment…"
                      disabled={commentBusy}
                    />
                    <button
                      type="submit"
                      className="mem-comment-form__send"
                      disabled={commentBusy || !draft.trim()}
                      aria-label="Post comment"
                    >
                      {commentBusy ? (
                        <span className="sp-spinner" aria-hidden="true" />
                      ) : (
                        <Send size={15} aria-hidden="true" />
                      )}
                    </button>
                  </form>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {composerOpen
        ? createPortal(
            <div
              className="mem-modal-overlay"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) closeComposer();
              }}
            >
              <section
                className="mem-modal"
                role="dialog"
                aria-modal="true"
                aria-label="Share a memory"
              >
                <div className="mem-composer__head">
                  <div>
                    <span className="sp-eyebrow">
                      <Camera size={13} aria-hidden="true" />
                      New memory
                    </span>
                    <h2 className="sp-section__title">Pin a new moment</h2>
                  </div>
                  <button
                    type="button"
                    className="mem-composer__close"
                    onClick={closeComposer}
                    aria-label="Close memory composer"
                    disabled={submitting}
                  >
                    <X size={18} />
                  </button>
                </div>

                {eligibleOutings.length === 0 && !isLoading ? (
                  <div className="sp-state sp-state--compact">
                    <strong>No eligible outings yet</strong>
                    <span>
                      You can add a memory after hosting an outing or attending
                      one that has been marked completed.
                    </span>
                    <Link
                      to="/student/outings"
                      className="sp-button sp-button--primary"
                    >
                      View my outings
                    </Link>
                  </div>
                ) : (
                  <form className="mem-composer__form" onSubmit={handleShare}>
                    <label className="mem-field">
                      <span>Which outing is this from?</span>
                      <select
                        value={selectedOutingId}
                        onChange={(event) =>
                          setSelectedOutingId(event.target.value)
                        }
                        disabled={submitting}
                        required
                      >
                        <option value="" disabled>
                          Choose an outing
                        </option>
                        {eligibleOutings.map((outing) => (
                          <option key={outing.id} value={outing.id}>
                            {outing.title} ·{" "}
                            {formatOutingDateTime(outing.startAt)}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="mem-field">
                      <span>What do you want to remember?</span>
                      <textarea
                        value={note}
                        onChange={(event) => setNote(event.target.value)}
                        placeholder="The little things, the big laughs, the best bite…"
                        rows={3}
                        maxLength={2000}
                        disabled={submitting}
                      />
                      <small>{note.length}/2000</small>
                    </label>

                    <div className="mem-field">
                      <span>Add a photo (optional)</span>
                      <label className="mem-upload">
                        <ImagePlus size={18} aria-hidden="true" />
                        <span>
                          {photo
                            ? photo.name
                            : "Choose a JPEG, PNG or WebP up to 5 MB"}
                        </span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          disabled={submitting}
                          onChange={(event) =>
                            handlePhotoChange(event.target.files?.[0] ?? null)
                          }
                        />
                      </label>
                      {photo ? (
                        <button
                          type="button"
                          className="sp-text-button"
                          onClick={() => setPhoto(null)}
                          disabled={submitting}
                        >
                          Remove photo <X size={13} aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>

                    {formError ? (
                      <p className="mem-form-error" role="alert">
                        {formError}
                      </p>
                    ) : null}

                    <div className="mem-composer__actions">
                      <button
                        type="button"
                        className="sp-button sp-button--ghost"
                        onClick={closeComposer}
                        disabled={submitting}
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="sp-button sp-button--primary"
                        disabled={submitting}
                      >
                        {submitting ? (
                          <>
                            <span className="sp-spinner" aria-hidden="true" />
                            Sharing…
                          </>
                        ) : (
                          <>
                            <Sparkles size={15} aria-hidden="true" />
                            Pin it to the wall
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                )}
              </section>
            </div>,
            document.body,
          )
        : null}

      {toast ? (
        <Toast
          label={toast.label}
          message={toast.message}
          onDismiss={() => setToast(null)}
        />
      ) : null}
    </StudentPageShell>
  );
}

export default MemoriesPage;
