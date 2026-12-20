import { useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Plus, Search, Sparkles, Trash2, X } from "lucide-react";

import {
  getCustomInterestEmoji,
  interestEmoji,
  saveCustomInterestEmoji,
} from "../utils/interestCategoryEmoji";
import { INTEREST_ICONS as INTEREST_EMOJIS } from "../utils/interestIcons";

import { getApiError } from "../../../shared/utils/getErrorMessage";
import Modal from "../../admin/components/Modal";
import "../../admin/components/admin-workflows.css";
import {
  createCustomInterest,
  deleteCustomInterest,
  getInterests,
} from "../api/interests.api";
import type { Interest } from "../types/interests.types";
import "../../keepsakes/styles/keepsakes.css";
import { Skeleton } from "../../../shared/components/Skeleton";

interface FlyingToken {
  id: number;
  label: string;
  fromX: number;
  fromY: number;
  dx: number;
  dy: number;
  launched: boolean;
}

interface InterestsShelfExperienceProps {
  interests: Interest[];
  selectedIds: number[];
  isLoading: boolean;
  loadError: string | null;
  busy?: boolean;
  title?: string;
  subtitle?: string;
  journeyLabel?: string;
  showShelf?: boolean;
  showCategories?: boolean;
  onToggle: (interestId: number) => void;
  onSurpriseMe?: () => void;
  onRetry: () => void;
  onCatalogChange: (updater: (prev: Interest[]) => Interest[]) => void;
  onRemovedFromSelection?: (interestId: number) => void;
  footer: ReactNode;
}

function groupByCategory(list: Interest[]) {
  const groups = new Map<string, Interest[]>();
  for (const interest of list) {
    const key = interest.category?.trim() || "Other";
    groups.set(key, [...(groups.get(key) ?? []), interest]);
  }
  return [...groups.entries()].sort(([a], [b]) => {
    if (a === "Other") return 1;
    if (b === "Other") return -1;
    return a.localeCompare(b);
  });
}

function InterestsShelfExperience({
  interests,
  selectedIds,
  isLoading,
  loadError,
  busy = false,
  title = "What's your world made of?",
  subtitle = "Pick the things you'd actually go out for. We use them to surface outings and people around campus.",
  journeyLabel = "YOUR WORLD · COLLECTING INTERESTS",
  showShelf = true,
  showCategories = true,
  onToggle,
  onSurpriseMe,
  onRetry,
  onCatalogChange,
  onRemovedFromSelection,
  footer,
}: InterestsShelfExperienceProps) {
  const shelfRef = useRef<HTMLDivElement | null>(null);
  const flyCounterRef = useRef(0);

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [flyingTokens, setFlyingTokens] = useState<FlyingToken[]>([]);

  // Custom interest creation modal state
  const [customOpen, setCustomOpen] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customCategory, setCustomCategory] = useState("");
  const [customEmoji, setCustomEmoji] = useState<string | null>(null);
  const [customBusy, setCustomBusy] = useState(false);
  const [customError, setCustomError] = useState("");
  const [customNotice, setCustomNotice] = useState("");

  // Custom interest inline deletion state
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [deleteError, setDeleteError] = useState("");

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const selectedInterests = useMemo(
    () => interests.filter((item) => selectedSet.has(item.id)),
    [interests, selectedSet],
  );

  const existingCategories = useMemo(() => {
    const set = new Set<string>();
    for (const item of interests) {
      if (item.category?.trim()) set.add(item.category.trim());
    }
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [interests]);

  const categoryFilterOptions = useMemo(() => {
    const keys = new Set<string>();
    for (const item of interests) {
      keys.add(item.category?.trim() || "Other");
    }
    return [...keys].sort((a, b) => {
      if (a === "Other") return 1;
      if (b === "Other") return -1;
      return a.localeCompare(b);
    });
  }, [interests]);

  const filteredInterests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return interests.filter((item) => {
      const cat = item.category?.trim() || "Other";
      if (
        showCategories &&
        selectedCategory !== "all" &&
        cat !== selectedCategory
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (showCategories && (item.category ?? "").toLowerCase().includes(q))
      );
    });
  }, [interests, search, selectedCategory, showCategories]);

  const grouped = useMemo(
    () =>
      showCategories
        ? groupByCategory(filteredInterests)
        : filteredInterests.length > 0
          ? ([["", filteredInterests]] as [string, Interest[]][])
          : [],
    [filteredInterests, showCategories],
  );

  const launchTokenToShelf = (
    interest: Interest,
    sourceEl: HTMLElement | null,
  ) => {
    if (
      !sourceEl ||
      !shelfRef.current ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const fromRect = sourceEl.getBoundingClientRect();
    const toRect = shelfRef.current.getBoundingClientRect();
    const flyId = ++flyCounterRef.current;

    const token: FlyingToken = {
      id: flyId,
      label: interest.name,
      fromX: fromRect.left + fromRect.width / 2 - 48,
      fromY: fromRect.top + fromRect.height / 2 - 16,
      dx: toRect.left + Math.min(toRect.width * 0.4, 220) - fromRect.left,
      dy: toRect.top + toRect.height * 0.55 - fromRect.top,
      launched: false,
    };

    setFlyingTokens((prev) => [...prev, token]);

    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        setFlyingTokens((prev) =>
          prev.map((item) =>
            item.id === flyId ? { ...item, launched: true } : item,
          ),
        );
      });
    });

    window.setTimeout(() => {
      setFlyingTokens((prev) => prev.filter((item) => item.id !== flyId));
    }, 460);
  };

  const handleTileClick = (
    interest: Interest,
    buttonEl: HTMLButtonElement | null,
  ) => {
    if (busy || customBusy || deletingId !== null) return;
    setDeleteError("");
    setCustomNotice("");
    const willSelect = !selectedSet.has(interest.id);
    if (willSelect) {
      launchTokenToShelf(interest, buttonEl);
    }
    onToggle(interest.id);
  };

  const handleOpenCustomForm = (prefill = "") => {
    setCustomName(prefill);
    setCustomCategory("");
    setCustomEmoji(null);
    setCustomError("");
    setCustomNotice("");
    setCustomOpen(true);
  };

  const handleCreateCustom = async (event: FormEvent) => {
    event.preventDefault();
    if (customBusy) return;

    const trimmedName = customName.trim();
    const trimmedCategory = customCategory.trim();

    if (trimmedName.length < 2 || trimmedName.length > 100) {
      setCustomError("Interest name must be between 2 and 100 characters.");
      return;
    }

    if (trimmedCategory.length > 100) {
      setCustomError("Category cannot exceed 100 characters.");
      return;
    }

    setCustomBusy(true);
    setCustomError("");
    setCustomNotice("");

    try {
      const created = await createCustomInterest({
        name: trimmedName,
        category: trimmedCategory || undefined,
      });

      if (customEmoji) {
        saveCustomInterestEmoji(created.id, customEmoji);
      }

      try {
        const refreshed = await getInterests();
        onCatalogChange(() => refreshed);
      } catch {
        onCatalogChange((prev) =>
          prev.some((item) => item.id === created.id)
            ? prev
            : [...prev, created].sort((a, b) => a.name.localeCompare(b.name)),
        );
      }

      setCustomOpen(false);
      setCustomName("");
      setCustomCategory("");
      setCustomEmoji(null);
      setCustomNotice(
        `Added "${created.name}". Tap it below whenever you want to add it to your shelf.`,
      );
    } catch (err) {
      setCustomError(getApiError(err).message);
    } finally {
      setCustomBusy(false);
    }
  };

  const handleConfirmDelete = async (interest: Interest) => {
    if (deletingId !== null) return;
    setDeletingId(interest.id);
    setDeleteError("");
    setCustomNotice("");

    try {
      await deleteCustomInterest(interest.id);
      setConfirmDeleteId(null);
      onCatalogChange((prev) => prev.filter((item) => item.id !== interest.id));
      onRemovedFromSelection?.(interest.id);
      setCustomNotice(`Deleted custom interest "${interest.name}".`);
    } catch (err) {
      setConfirmDeleteId(null);
      setDeleteError(getApiError(err).message);
    } finally {
      setDeletingId(null);
    }
  };

  const renderInterestTile = (interest: Interest) => {
    const on = selectedSet.has(interest.id);
    const isConfirming = confirmDeleteId === interest.id;
    const isDeleting = deletingId === interest.id;

    return (
      <div className="ks-token-tile-group" key={interest.id}>
        <button
          type="button"
          className={`ks-token-tile ${on ? "is-selected" : ""}`}
          aria-pressed={on}
          onClick={(event) => handleTileClick(interest, event.currentTarget)}
          disabled={busy || isDeleting || (!interest.isActive && !on)}
        >
          <span aria-hidden="true">
            {interestEmoji(
              interest.name,
              interest.category,
              interest.icon ?? getCustomInterestEmoji(interest.id),
            )}
          </span>
          <span>{interest.name}</span>
          {interest.isCustom && (
            <span className="ks-token-tile__badge">Custom</span>
          )}
          {!interest.isActive && (
            <span className="ks-token-tile__badge">Inactive</span>
          )}
        </button>

        {interest.canDelete &&
          (isConfirming ? (
            <span className="ks-inline-confirm">
              <span>Delete?</span>
              <button
                type="button"
                className="ks-inline-confirm__yes"
                onClick={() => handleConfirmDelete(interest)}
                disabled={isDeleting}
              >
                {isDeleting ? "Deleting…" : "Confirm"}
              </button>
              <button
                type="button"
                className="ks-inline-confirm__no"
                onClick={() => setConfirmDeleteId(null)}
                disabled={isDeleting}
              >
                Keep
              </button>
            </span>
          ) : (
            <button
              type="button"
              className="ks-delete-chip-btn"
              onClick={() => {
                setDeleteError("");
                setConfirmDeleteId(interest.id);
              }}
              disabled={busy || isDeleting}
              aria-label={`Delete custom interest ${interest.name}`}
              title="Delete custom interest"
            >
              <Trash2 size={14} aria-hidden="true" />
            </button>
          ))}
      </div>
    );
  };

  return (
    <div className="keepsake-page keepsake-page--narrow">
      <header className="ks-header">
        <div>
          <div className="ks-journey-mark">
            <span className="ks-journey-thread" aria-hidden="true">
              <span />
            </span>
            <span>{journeyLabel}</span>
          </div>
          <h1 className="ks-display-title">{title}</h1>
          {subtitle && <p className="ks-subtitle">{subtitle}</p>}
        </div>

        {onSurpriseMe && !isLoading && interests.length > 0 && (
          <button
            type="button"
            className="ks-btn ks-btn--secondary"
            onClick={onSurpriseMe}
            disabled={busy}
          >
            <Sparkles size={15} aria-hidden="true" />
            Surprise me
          </button>
        )}
      </header>

      {/* The Shelf — always visible so loaded selected tokens stay preserved on retry */}
      {showShelf && (
      <section className="ks-moment-panel" ref={shelfRef} aria-label="Selected interests shelf">
        <div className="ks-shelf-top">
          <span className="ks-shelf-label">
            <Sparkles size={13} aria-hidden="true" />
            Your Shelf
          </span>
          <span className="ks-shelf-count" aria-live="polite">
            {selectedInterests.length}{" "}
            {selectedInterests.length === 1 ? "token" : "tokens"}
          </span>
        </div>

        <div className="ks-shelf-tokens">
          {selectedInterests.length === 0 ? (
            <p className="ks-shelf-empty">Tap what you love. It lands here.</p>
          ) : (
            selectedInterests.map((interest) => (
              <button
                key={interest.id}
                type="button"
                className="ks-shelf-token"
                onClick={() => onToggle(interest.id)}
                disabled={busy}
                aria-label={`Remove ${interest.name} from your shelf`}
              >
                <span aria-hidden="true">
                  {interestEmoji(
                    interest.name,
                    interest.category,
                    interest.icon ?? getCustomInterestEmoji(interest.id),
                  )}
                </span>
                <span>{interest.name}</span>
                <span className="ks-shelf-token__x" aria-hidden="true">
                  ×
                </span>
              </button>
            ))
          )}
        </div>
        <div className="ks-shelf-ledge" aria-hidden="true" />
      </section>
      )}

      {isLoading ? (
        <div className="ks-categories-stack" role="status" aria-busy="true" aria-label="Loading interests">
          {Array.from({ length: showCategories ? 3 : 1 }, (_, group) => (
            <section className={showCategories ? "ks-category-band" : undefined} key={group}>
              {showCategories && <div className="ks-category-band__head"><Skeleton width={100} height={18} /></div>}
              <div className={showCategories ? "ks-tiles-wrap" : "ks-tiles-wrap ks-tiles-wrap--flat"}>
                {[116, 148, 128, 104, 156, 136, 120, 144].map((width, index) => (
                  <Skeleton key={index} className="ks-interest-skeleton" width={width} height={44} radius={999} />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : loadError ? (
        <div className="ks-empty-card" role="alert">
          <h3>Couldn&apos;t load your interests catalog</h3>
          <p>{loadError}</p>
          <button
            type="button"
            className="ks-btn ks-btn--primary"
            onClick={onRetry}
          >
            Try again
          </button>
        </div>
      ) : (
        <>
          <div className="ks-world-controls">
            <div className="ks-search-wrap">
              <Search size={16} className="ks-search-icon" aria-hidden="true" />
              <input
                type="search"
                className="ks-search-input"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={
                  showCategories
                    ? "Search interests or categories…"
                    : "Search interests…"
                }
                aria-label="Search interests"
              />
              {search && (
                <button
                  type="button"
                  className="ks-search-clear"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              )}
            </div>

            {!customOpen && (
              <button
                type="button"
                className="ks-add-tile"
                onClick={() => handleOpenCustomForm(search.trim())}
                disabled={busy}
              >
                <Plus size={16} aria-hidden="true" />
                Add your own
              </button>
            )}
          </div>

          {showCategories && categoryFilterOptions.length > 1 && (
            <div
              role="group"
              aria-label="Filter interests by category"
              style={{ display: "flex", flexWrap: "wrap", gap: 8 }}
            >
              <button
                type="button"
                className={`ks-tab ${selectedCategory === "all" ? "is-active" : ""}`}
                style={{ minHeight: 36, padding: "0 14px", fontSize: 13 }}
                onClick={() => setSelectedCategory("all")}
              >
                All categories
              </button>
              {categoryFilterOptions.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`ks-tab ${selectedCategory === cat ? "is-active" : ""}`}
                  style={{ minHeight: 36, padding: "0 14px", fontSize: 13 }}
                  onClick={() => setSelectedCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}

          {customOpen && (
            <Modal
              title="Add custom interest"
              description="Custom student interests appear alongside the catalog for you to collect."
              size="lg"
              onClose={() => {
                if (!customBusy) setCustomOpen(false);
              }}
              footer={
                <>
                  <button
                    type="button"
                    className="admin-button"
                    onClick={() => setCustomOpen(false)}
                    disabled={customBusy}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    form="student-custom-interest-form"
                    className="admin-button admin-button--primary"
                    disabled={customBusy}
                  >
                    {customBusy ? "Creating…" : "Create custom interest"}
                  </button>
                </>
              }
            >
              <form
                id="student-custom-interest-form"
                className="admin-modal-form"
                onSubmit={handleCreateCustom}
              >
                <div className="admin-modal-card">
                  <div className="admin-modal-card__head">
                    <span className="admin-modal-card__icon" aria-hidden="true">
                      <Sparkles size={18} />
                    </span>
                    <div>
                      <h3>Custom interest details</h3>
                      <p>
                        Names are matched case-insensitively across official and
                        custom interests.
                      </p>
                    </div>
                  </div>

                  <div className="admin-modal-form__grid">
                    <label className="admin-field" htmlFor="custom-interest-name">
                      <span>Name</span>
                      <input
                        id="custom-interest-name"
                        type="text"
                        value={customName}
                        minLength={2}
                        maxLength={100}
                        onChange={(event) => setCustomName(event.target.value)}
                        placeholder="e.g. Analog Photography"
                        disabled={customBusy}
                        required
                      />
                      <span className="admin-field__hint">
                        {customName.trim().length}/100 characters
                      </span>
                    </label>

                    {showCategories && (
                      <label
                        className="admin-field"
                        htmlFor="custom-interest-category"
                      >
                        <span>Category (optional)</span>
                        <input
                          id="custom-interest-category"
                          type="text"
                          list="irl-interest-categories"
                          value={customCategory}
                          maxLength={100}
                          onChange={(event) =>
                            setCustomCategory(event.target.value)
                          }
                          placeholder="e.g. Creative, Outdoors"
                          disabled={customBusy}
                        />
                        <datalist id="irl-interest-categories">
                          {existingCategories.map((cat) => (
                            <option key={cat} value={cat} />
                          ))}
                        </datalist>
                      </label>
                    )}
                  </div>
                </div>

                <fieldset className="interest-icon-picker" disabled={customBusy}>
                  <legend>Choose an icon</legend>
                  <button
                    type="button"
                    className="admin-button admin-button--small"
                    aria-pressed={customEmoji === null}
                    onClick={() => setCustomEmoji(null)}
                  >
                    <span aria-hidden="true">
                      {interestEmoji(customName, customCategory)}
                    </span>{" "}
                    Suggested for this interest
                  </button>
                  <div className="interest-icon-picker__grid">
                    {INTEREST_EMOJIS.map((icon, index) => (
                      <button
                        type="button"
                        key={icon}
                        className="interest-icon-picker__option"
                        aria-label={`Choose ${icon} icon ${index + 1}`}
                        aria-pressed={customEmoji === icon}
                        onClick={() => setCustomEmoji(icon)}
                      >
                        {icon}
                      </button>
                    ))}
                  </div>
                </fieldset>

                {customError && (
                  <div className="ks-alert" role="alert">
                    {customError}
                  </div>
                )}
              </form>
            </Modal>
          )}

          {customNotice && (
            <div
              role="status"
              style={{
                padding: "11px 16px",
                borderRadius: 14,
                background: "var(--color-success-bg, #f4fbf7)",
                border: "1px solid var(--color-success, #1a5b3c)",
                color: "var(--color-success, #1a5b3c)",
                fontSize: 13.5,
                fontWeight: 500,
              }}
            >
              {customNotice}
            </div>
          )}

          {deleteError && (
            <div className="ks-alert" role="alert">
              {deleteError}
            </div>
          )}

          {interests.length === 0 ? (
            <div className="ks-empty-card">
              <h3>No interests are available yet</h3>
              <p>Be the first to add a custom interest to kick things off.</p>
              <button
                type="button"
                className="ks-btn ks-btn--primary"
                onClick={() => handleOpenCustomForm("")}
              >
                <Plus size={16} aria-hidden="true" />
                Add your own
              </button>
            </div>
          ) : grouped.length === 0 ? (
            <div className="ks-empty-card">
              <h3>
                {search.trim()
                  ? `No matches for "${search.trim()}"`
                  : `Nothing in "${selectedCategory}" yet`}
              </h3>
              <p>
                {search.trim()
                  ? "Nothing in the catalog matches that filter yet — you can clear filters or turn it into your own custom interest."
                  : showCategories
                    ? "Try another category or create your own custom interest."
                    : "Try a different search or create your own custom interest."}
              </p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                <button
                  type="button"
                  className="ks-btn ks-btn--secondary"
                  onClick={() => {
                    setSearch("");
                    setSelectedCategory("all");
                  }}
                >
                  Clear filters
                </button>
                {search.trim().length >= 2 ? (
                  <button
                    type="button"
                    className="ks-btn ks-btn--primary"
                    onClick={() => handleOpenCustomForm(search.trim())}
                  >
                    <Plus size={16} aria-hidden="true" />
                    Create &ldquo;{search.trim()}&rdquo;
                  </button>
                ) : (
                  <button
                    type="button"
                    className="ks-btn ks-btn--primary"
                    onClick={() => handleOpenCustomForm("")}
                  >
                    <Plus size={16} aria-hidden="true" />
                    Add your own
                  </button>
                )}
              </div>
            </div>
          ) : showCategories ? (
            <div className="ks-categories-stack">
              {grouped.map(([category, items]) => (
                <section className="ks-category-band" key={category}>
                  <header className="ks-category-band__head">
                    <span className="ks-category-accent" aria-hidden="true" />
                    <h2 className="ks-category-title">{category}</h2>
                    <span className="ks-category-count">
                      {items.length} {items.length === 1 ? "item" : "items"}
                    </span>
                  </header>

                  <div className="ks-tiles-wrap">
                    {items.map(renderInterestTile)}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <div className="ks-tiles-wrap ks-tiles-wrap--flat">
              {filteredInterests.map(renderInterestTile)}
            </div>
          )}

          {footer}
        </>
      )}

      {flyingTokens.map((token) => (
        <span
          key={token.id}
          className="ks-flying-token"
          aria-hidden="true"
          style={{
            left: token.fromX,
            top: token.fromY,
            transform: token.launched
              ? `translate3d(${token.dx}px, ${token.dy}px, 0) scale(0.84)`
              : "translate3d(0, 0, 0) scale(1)",
            opacity: token.launched ? 0 : 1,
          }}
        >
          {token.label}
        </span>
      ))}
    </div>
  );
}

export default InterestsShelfExperience;
