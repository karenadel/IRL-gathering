import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLocation } from "react-router-dom";
import { Link } from "react-router-dom";
import {
  Heart,
  ImagePlus,
  MessageCircle,
  Pencil,
  Check,
  Plus,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";

import { useAuth } from "../../auth/hooks/useAuth";
import { Skeleton, SkeletonText } from "../../../shared/components/Skeleton";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import { getInitials } from "../../../shared/utils/initials";
import { uploadOutingImage } from "../../outings/services/outingService";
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
import "../pages/memories.css";

interface OutingMemoriesSectionProps {
  outingId: string;
  outingTitle: string;
  canAttemptPost: boolean;
  onToast: (toast: { label?: string; message: string }) => void;
  openSignal?: number;
}

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const ALLOWED_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

function OutingMemoriesSection({
  outingId,
  outingTitle,
  canAttemptPost,
  onToast,
  openSignal,
}: OutingMemoriesSectionProps) {
  const { user } = useAuth();
  const { hash } = useLocation();
  const scrolledTo = useRef("");
  const [retryCount, setRetryCount] = useState(0);
  const fetchKey = `${outingId}|${retryCount}`;

  const [state, setState] = useState<{
    key: string;
    items: MemoryItem[];
    error: string | null;
  }>({ key: "", items: [], error: null });

  const [busyLikes, setBusyLikes] = useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [busyComments, setBusyComments] = useState<Record<string, boolean>>({});
  const [confirmMemoryId, setConfirmMemoryId] = useState<string | null>(null);
  const [deletingMemoryId, setDeletingMemoryId] = useState<string | null>(null);
  const [confirmCommentKey, setConfirmCommentKey] = useState<string | null>(null);
  const [editingCommentKey, setEditingCommentKey] = useState<string | null>(null);
  const [commentEditDraft, setCommentEditDraft] = useState("");
  const [savingComment, setSavingComment] = useState(false);
  const [deletingCommentKey, setDeletingCommentKey] = useState<string | null>(null);
  const [editingMemoryId, setEditingMemoryId] = useState<string | null>(null);
  const [editNote, setEditNote] = useState("");
  const [editPhoto, setEditPhoto] = useState<File | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [editSaving, setEditSaving] = useState(false);

  const [composerOpen, setComposerOpen] = useState(false);
  useEffect(() => {
    if (!openSignal) return;
    window.requestAnimationFrame(() => setComposerOpen(true));
  }, [openSignal]);
  useEffect(() => {
    if (!composerOpen || !openSignal) return;
    window.requestAnimationFrame(() => {
      document.getElementById("memory-composer")?.scrollIntoView({ block: "center" });
      document.getElementById("memory-composer-note")?.focus();
    });
  }, [composerOpen, openSignal]);
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;

    getOutingMemories(outingId)
      .then((items) => {
        if (cancelled) return;
        setState({ key: fetchKey, items, error: null });
      })
      .catch((error) => {
        if (cancelled) return;
        setState({ key: fetchKey, items: [], error: getApiError(error).message });
      });

    return () => {
      cancelled = true;
    };
  }, [outingId, fetchKey]);

  const isLoading = state.key !== fetchKey;
  useEffect(() => {
    if (isLoading || !/^#memory-[1-9]\d*$/.test(hash) || scrolledTo.current === `${outingId}${hash}`) return;
    const target = document.getElementById(hash.slice(1));
    if (!target) return;
    target.scrollIntoView({ block: "center" });
    target.focus({ preventScroll: true });
    scrolledTo.current = `${outingId}${hash}`;
  }, [hash, outingId, isLoading, state.items]);

  const updateMemory = (
    memoryId: string,
    updater: (memory: MemoryItem) => MemoryItem,
  ) => {
    setState((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.id === memoryId ? updater(item) : item,
      ),
    }));
  };

  const handleReaction = async (memory: MemoryItem) => {
    if (busyLikes[memory.id]) return;
    const wasLiked = memory.hasReacted;
    setBusyLikes((prev) => ({ ...prev, [memory.id]: true }));

    try {
      const result = await setMemoryReaction(outingId, memory.id, !wasLiked);
      updateMemory(memory.id, (current) => ({
        ...current,
        reactionCount: result.reactionCount,
        hasReacted: result.hasReacted,
      }));
    } catch (error) {
      onToast({
        label: "Couldn't send love",
        message: getApiError(error).message,
      });
    } finally {
      setBusyLikes((prev) => ({ ...prev, [memory.id]: false }));
    }
  };

  const handleComment = async (memoryId: string) => {
    const content = (commentDrafts[memoryId] ?? "").trim();
    if (!content || busyComments[memoryId]) return;
    setBusyComments((prev) => ({ ...prev, [memoryId]: true }));

    try {
      const comment = await addMemoryComment(outingId, memoryId, content);
      updateMemory(memoryId, (current) => ({
        ...current,
        comments: [...current.comments, comment],
      }));
      setCommentDrafts((prev) => ({ ...prev, [memoryId]: "" }));
    } catch (error) {
      onToast({
        label: "Comment not posted",
        message: getApiError(error).message,
      });
    } finally {
      setBusyComments((prev) => ({ ...prev, [memoryId]: false }));
    }
  };

  const handleDeleteMemory = async (memoryId: string) => {
    if (deletingMemoryId) return;
    setDeletingMemoryId(memoryId);
    try {
      await deleteMemory(outingId, memoryId);
      setState((prev) => ({
        ...prev,
        items: prev.items.filter((item) => item.id !== memoryId),
      }));
      setConfirmMemoryId((current) => (current === memoryId ? null : current));
      onToast({
        label: "Memory deleted",
        message: "Your memory was removed.",
      });
    } catch (error) {
      onToast({
        label: "Couldn't delete memory",
        message: getApiError(error).message,
      });
    } finally {
      setDeletingMemoryId(null);
    }
  };

  const startEditMemory = (memory: MemoryItem) => {
    setConfirmMemoryId(null);
    setEditingMemoryId(memory.id);
    setEditNote(memory.note ?? "");
    setEditPhoto(null);
    setEditError(null);
  };

  const cancelEditMemory = () => {
    if (editSaving) return;
    setEditingMemoryId(null);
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

  const handleSaveMemoryEdit = async (memory: MemoryItem) => {
    if (editSaving) return;
    const trimmed = editNote.trim();
    if (!trimmed && !editPhoto && !memory.photoUrl) {
      setEditError("Add a note or a photo.");
      return;
    }
    setEditSaving(true);
    setEditError(null);
    try {
      let photoUrl = memory.photoUrl;
      if (editPhoto) photoUrl = await uploadOutingImage(editPhoto);
      const updated = await updateMemoryRequest(outingId, memory.id, {
        note: trimmed || null,
        photoUrl: photoUrl ?? null,
      });
      updateMemory(memory.id, () => updated);
      setEditingMemoryId(null);
      setEditNote("");
      setEditPhoto(null);
      setEditError(null);
      onToast({
        label: "Memory updated",
        message: "Your changes were saved.",
      });
    } catch (error) {
      setEditError(getApiError(error).message);
    } finally {
      setEditSaving(false);
    }
  };

  const handleDeleteComment = async (memoryId: string, commentId: string) => {
    const commentKey = `${memoryId}:${commentId}`;
    if (deletingCommentKey) return;
    setDeletingCommentKey(commentKey);
    try {
      await deleteMemoryComment(outingId, memoryId, commentId);
      updateMemory(memoryId, (current) => ({
        ...current,
        comments: current.comments.filter((comment) => comment.id !== commentId),
      }));
      setConfirmCommentKey((current) =>
        current === commentKey ? null : current,
      );
      onToast({
        label: "Comment deleted",
        message: "Your comment was removed.",
      });
    } catch (error) {
      onToast({
        label: "Couldn't delete comment",
        message: getApiError(error).message,
      });
    } finally {
      setDeletingCommentKey(null);
    }
  };

  const handleSaveComment = async (memoryId: string, commentId: string) => {
    const content = commentEditDraft.trim();
    if (!content || savingComment) return;
    setSavingComment(true);
    try {
      const updated = await updateMemoryComment(outingId, memoryId, commentId, content);
      updateMemory(memoryId, (memory) => ({
        ...memory, comments: memory.comments.map((comment) => comment.id === commentId ? { ...comment, content: updated.content } : comment),
      }));
      setEditingCommentKey(null);
    } catch (error) {
      onToast({ label: "Couldn't edit comment", message: getApiError(error).message });
    } finally {
      setSavingComment(false);
    }
  };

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

  const handleShare = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = note.trim();
    if (!trimmed && !photo) {
      setFormError("Add a note or a photo.");
      return;
    }

    setSubmitting(true);
    setFormError(null);

    try {
      let photoUrl: string | undefined;
      if (photo) {
        photoUrl = await uploadOutingImage(photo);
      }
      const created = await createMemory(outingId, {
        ...(trimmed ? { note: trimmed } : {}),
        ...(photoUrl ? { photoUrl } : {}),
      });
      setState((prev) => ({
        ...prev,
        items: [created, ...prev.items],
      }));
      setNote("");
      setPhoto(null);
      setComposerOpen(false);
      onToast({
        label: "Memory added",
        message: `Added your memory to "${outingTitle}".`,
      });
    } catch (error) {
      setFormError(getApiError(error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="outing-details-section">
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
          flexWrap: "wrap",
          marginBottom: "14px",
        }}
      >
        <h2 className="outing-details-section__title" style={{ margin: 0 }}>
          Memories ({state.items.length})
        </h2>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
          <Link to="/student/memories" className="outing-btn outing-btn--secondary">
            Memory wall →
          </Link>
          {canAttemptPost && (
            <button
              type="button"
              className="outing-btn outing-btn--primary"
              onClick={() => {
                setFormError(null);
                setComposerOpen((open) => !open);
              }}
            >
              {composerOpen ? (
                <>
                  <X size={15} aria-hidden="true" />
                  Close
                </>
              ) : (
                <>
                  <Plus size={15} aria-hidden="true" />
                  Add memory
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {composerOpen && (
        <form
          id="memory-composer"
          className="mem-composer mem-composer__form"
          style={{ marginBottom: "16px" }}
          onSubmit={(event) => void handleShare(event)}
        >
          <label className="mem-field">
            <span>Note</span>
            <textarea
              id="memory-composer-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Share a moment from this outing…"
              rows={3}
              maxLength={2000}
              disabled={submitting}
            />
            <small>{note.length}/2000</small>
          </label>

          <div className="mem-field">
            <span>Photo (optional)</span>
            <label className="mem-upload">
              <ImagePlus size={18} aria-hidden="true" />
              <span>
                {photo ? photo.name : "Choose a JPEG, PNG or WebP up to 5 MB"}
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
          </div>

          {formError && (
            <p className="mem-form-error" role="alert">
              {formError}
            </p>
          )}

          <div className="mem-composer__actions">
            <button
              type="submit"
              className="outing-btn outing-btn--primary"
              disabled={submitting}
            >
              <Sparkles size={15} aria-hidden="true" />
              {submitting ? "Posting…" : "Post memory"}
            </button>
          </div>
        </form>
      )}

      {isLoading ? (
        <div className="mem-grid" role="status" aria-label="Loading outing memories">
          {[0, 1, 2].map((index) => (
            <div className="mem-card mem-card--skeleton" key={index} aria-hidden="true">
              <div className="mem-card__skeleton-photo">
                <Skeleton height={150} radius={0} />
              </div>
              <div className="mem-card__body">
                <div className="mem-author">
                  <Skeleton width={38} height={38} radius={999} />
                  <div className="mem-card__skeleton-copy">
                    <Skeleton width="46%" height={11} radius={999} />
                    <Skeleton width="30%" height={9} radius={999} />
                  </div>
                </div>
                <SkeletonText lines={3} />
              </div>
            </div>
          ))}
        </div>
      ) : state.error ? (
        <div className="outing-inline-error" role="alert">
          <span>{state.error} </span>
          <button
            type="button"
            className="dashboard-retry-button"
            onClick={() => setRetryCount((count) => count + 1)}
          >
            Retry
          </button>
        </div>
      ) : state.items.length === 0 ? (
        <p className="outing-details-empty">
          No memories have been posted for this outing yet.
        </p>
      ) : (
        <div className="mem-grid">
          {state.items.map((memory) => {
            const liked = memory.hasReacted;
            const draft = commentDrafts[memory.id] ?? "";
            const commentBusy = Boolean(busyComments[memory.id]);
            const isOwnMemory =
              memory.author.id !== null && memory.author.id === user?.id;
            const isConfirmingMemory = confirmMemoryId === memory.id;
            const isDeletingMemory = deletingMemoryId === memory.id;
            const isEditingMemory = editingMemoryId === memory.id;

            return (
              <article
                key={memory.id}
                id={`memory-${memory.id}`}
                tabIndex={-1}
                className={`mem-card ${memory.photoUrl ? "mem-card--photo" : "mem-card--note"}`}
              >
                {memory.photoUrl && (
                  <div className="mem-card__photo">
                    <img
                      src={memory.photoUrl}
                      alt={memory.note ?? `Memory from ${outingTitle}`}
                      loading="lazy"
                    />
                  </div>
                )}

                <div className="mem-card__body">
                  <header className="mem-card__head">
                    <div className="mem-author">
                      <span className="mem-avatar mem-avatar--0" aria-hidden="true">
                        {memory.author.profilePhotoUrl ? (
                          <img src={memory.author.profilePhotoUrl} alt="" />
                        ) : (
                          getInitials(memory.author.fullName, "?")
                        )}
                      </span>
                      <div className="mem-author__copy">
                        <strong>{memory.author.fullName}</strong>
                        <span>
                          {new Date(memory.createdAt).toLocaleDateString("en-GB", {
                            day: "numeric",
                            month: "short",
                          })}
                        </span>
                      </div>
                    </div>
                    {isOwnMemory && (
                      <div className="mem-card__head-right">
                        <button
                          type="button"
                          className="mem-icon-edit"
                          onClick={() =>
                            isEditingMemory
                              ? cancelEditMemory()
                              : startEditMemory(memory)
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
                            setConfirmMemoryId(
                              isConfirmingMemory ? null : memory.id,
                            )
                          }
                          disabled={isDeletingMemory || editSaving}
                          aria-label="Delete memory"
                          aria-expanded={isConfirmingMemory}
                        >
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </header>

                  {isOwnMemory && isConfirmingMemory && (
                    <div className="mem-delete-confirm" role="alert">
                      <span>Delete this memory permanently?</span>
                      <div className="mem-delete-confirm__actions">
                        <button
                          type="button"
                          className="mem-delete-confirm__btn mem-delete-confirm__btn--danger"
                          disabled={isDeletingMemory}
                          onClick={() => void handleDeleteMemory(memory.id)}
                        >
                          {isDeletingMemory ? "Deleting…" : "Delete"}
                        </button>
                        <button
                          type="button"
                          className="mem-delete-confirm__btn"
                          disabled={isDeletingMemory}
                          onClick={() => setConfirmMemoryId(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {isOwnMemory && isEditingMemory && (
                    <form
                      className="mem-edit-form"
                      onSubmit={(event) => {
                        event.preventDefault();
                        void handleSaveMemoryEdit(memory);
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
                          placeholder="Share a moment from this outing…"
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

                      {editError && (
                        <p className="mem-form-error" role="alert">
                          {editError}
                        </p>
                      )}

                      <div className="mem-composer__actions">
                        <button
                          type="button"
                          className="outing-btn outing-btn--secondary"
                          onClick={cancelEditMemory}
                          disabled={editSaving}
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="outing-btn outing-btn--primary"
                          disabled={editSaving}
                        >
                          {editSaving ? "Saving…" : "Save changes"}
                        </button>
                      </div>
                    </form>
                  )}

                  {!isEditingMemory && memory.note && <p className="mem-card__note">{memory.note}</p>}

                  <div className="mem-card__actions">
                    <button
                      type="button"
                      className={`mem-like ${liked ? "is-liked" : ""}`}
                      disabled={Boolean(busyLikes[memory.id])}
                      onClick={() => void handleReaction(memory)}
                      aria-pressed={liked}
                    >
                      <Heart
                        size={16}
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

                  {memory.comments.length > 0 && (
                    <ul className="mem-comments" aria-label="Comments">
                      {memory.comments.map((comment) => {
                        const commentKey = `${memory.id}:${comment.id}`;
                        const isOwnComment =
                          comment.author.id !== null &&
                          comment.author.id === user?.id;
                        const isConfirmingComment =
                          confirmCommentKey === commentKey;
                        const isDeletingComment =
                          deletingCommentKey === commentKey;

                        return (
                          <li key={comment.id} className="mem-comment">
                            <span className="mem-avatar mem-avatar--sm mem-avatar--2" aria-hidden="true">
                              {comment.author.profilePhotoUrl ? (
                                <img src={comment.author.profilePhotoUrl} alt="" />
                              ) : (
                                getInitials(comment.author.fullName, "?")
                              )}
                            </span>
                            <div className="mem-comment__bubble">
                              <div className="mem-comment__meta">
                                <strong>{comment.author.fullName}</strong>
                                {isOwnComment && (
                                  <div className="mem-comment__right">
                                    {isConfirmingComment ? (
                                      <span className="mem-comment__confirm">
                                        <button
                                          type="button"
                                          className="mem-comment__confirm-btn mem-comment__confirm-btn--danger"
                                          disabled={isDeletingComment}
                                          onClick={() =>
                                            void handleDeleteComment(
                                              memory.id,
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
                                    )}
                                  </div>
                                )}
                              </div>
                              {editingCommentKey === commentKey ? (
                                <form className="mem-comment-edit" onSubmit={(event) => { event.preventDefault(); void handleSaveComment(memory.id, comment.id); }}>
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
                  )}

                  <form
                    className="mem-comment-form"
                    onSubmit={(event) => {
                      event.preventDefault();
                      void handleComment(memory.id);
                    }}
                  >
                    <input
                      type="text"
                      value={draft}
                      maxLength={2000}
                      placeholder="Add a comment…"
                      disabled={commentBusy}
                      onChange={(event) =>
                        setCommentDrafts((prev) => ({
                          ...prev,
                          [memory.id]: event.target.value,
                        }))
                      }
                    />
                    <button
                      type="submit"
                      className="mem-comment-form__send"
                      disabled={commentBusy || !draft.trim()}
                      aria-label="Post comment"
                    >
                      <Send size={14} aria-hidden="true" />
                    </button>
                  </form>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default OutingMemoriesSection;
