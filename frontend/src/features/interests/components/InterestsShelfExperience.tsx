import { useMemo, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { Check, Plus, Search, Sparkles, Trash2, X } from "lucide-react";

import { interestEmoji } from "../utils/interestCategoryEmoji";

import { getApiError } from "../../../shared/utils/getErrorMessage";
import {
  createCustomInterest,
  deleteCustomInterest,
  getInterests,
} from "../api/interests.api";
import type { Interest } from "../types/interests.types";
import {
  getInterestIconDefinition,
  INTEREST_ICON_GROUPS,
  INTEREST_ICONS,
  InterestIcon,
  resolveCategoryTheme,
  resolveDefaultInterestIconKey,
  saveCustomInterestIconPreference,
  type InterestIconGroupId,
} from "../utils/interestIcons.tsx";
import "../../keepsakes/styles/keepsakes.css";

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

  // Custom interest creation ticket state
  const [customOpen, setCustomOpen] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customCategory, setCustomCategory] = useState("");
  const [customIconKey, setCustomIconKey] = useState<string | null>(null);
  const [iconGroupFilter, setIconGroupFilter] = useState<"all" | InterestIconGroupId>("all");
  const [iconSearch, setIconSearch] = useState("");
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
      if (selectedCategory !== "all" && cat !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.category ?? "").toLowerCase().includes(q)
      );
    });
  }, [interests, search, selectedCategory]);

  const filteredPickerIcons = useMemo(() => {
    const q = iconSearch.trim().toLowerCase();
    return INTEREST_ICONS.filter((entry) => {
      if (iconGroupFilter !== "all" && entry.group !== iconGroupFilter) {
        return false;
      }
      if (!q) return true;
      return (
        entry.label.toLowerCase().includes(q) ||
        entry.key.toLowerCase().includes(q) ||
        entry.keywords.some((kw) => kw.includes(q))
      );
    });
  }, [iconGroupFilter, iconSearch]);

  const previewDefaultIconKey = useMemo(
    () => resolveDefaultInterestIconKey(customName, customCategory),
    [customName, customCategory],
  );
  const effectivePreviewIconKey = customIconKey ?? previewDefaultIconKey;
  const effectivePreviewIconDef = useMemo(
    () => getInterestIconDefinition(effectivePreviewIconKey),
    [effectivePreviewIconKey],
  );
  const previewCategoryTheme = useMemo(
    () => resolveCategoryTheme(customCategory),
    [customCategory],
  );

  const grouped = useMemo(
    () => groupByCategory(filteredInterests),
    [filteredInterests],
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
    setCustomIconKey(null);
    setIconGroupFilter("all");
    setIconSearch("");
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

      if (customIconKey) {
        saveCustomInterestIconPreference(created.id, customIconKey);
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
      setCustomIconKey(null);
      setIconSearch("");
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
                {interest.icon ? (
                  <span aria-hidden="true">
                    {interestEmoji(interest.name, interest.category, interest.icon)}
                  </span>
                ) : (
                  <InterestIcon
                    id={interest.id}
                    name={interest.name}
                    category={interest.category}
                    size={14}
                  />
                )}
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

      {isLoading ? (
        <div className="ks-categories-stack" aria-busy="true" aria-label="Loading interests">
          <div className="ks-skeleton-ticket" />
          <div className="ks-skeleton-ticket" />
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
                placeholder="Search interests or categories…"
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

          {categoryFilterOptions.length > 1 && (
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
            <form
              className="ks-ticket ks-custom-ticket"
              onSubmit={handleCreateCustom}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  marginBottom: 14,
                }}
              >
                <div>
                  <h2
                    style={{
                      margin: 0,
                      fontFamily: "var(--font-display)",
                      fontSize: 22,
                      color: "var(--ks-plum)",
                    }}
                  >
                    Create a custom interest
                  </h2>
                  <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--ks-muted)" }}>
                    Once created, tap it below to collect it on your shelf.
                  </p>
                </div>
                <button
                  type="button"
                  className="ks-btn ks-btn--secondary ks-btn--compact"
                  onClick={() => setCustomOpen(false)}
                  disabled={customBusy}
                >
                  Close
                </button>
              </div>

              <div className="ks-form-grid">
                <div className="ks-field">
                  <label htmlFor="custom-interest-name">Interest name</label>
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
                </div>

                <div className="ks-field">
                  <label htmlFor="custom-interest-category">
                    Category (optional)
                  </label>
                  <input
                    id="custom-interest-category"
                    type="text"
                    list="irl-interest-categories"
                    value={customCategory}
                    maxLength={100}
                    onChange={(event) => setCustomCategory(event.target.value)}
                    placeholder="e.g. Creative, Outdoors"
                    disabled={customBusy}
                  />
                  <datalist id="irl-interest-categories">
                    {existingCategories.map((cat) => (
                      <option key={cat} value={cat} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="ks-custom-builder-row">
                {/* Live Interest Card Preview */}
                <div className="ks-interest-preview-wrap">
                  <span className="ks-builder-label">Live preview</span>
                  <div
                    className="ks-interest-preview-card"
                    style={
                      {
                        "--ks-prev-surface": previewCategoryTheme.surfaceBg,
                        "--ks-prev-border": previewCategoryTheme.borderColor,
                        "--ks-prev-bubble-bg": previewCategoryTheme.bubbleBg,
                        "--ks-prev-bubble-color": previewCategoryTheme.bubbleColor,
                        "--ks-prev-badge-bg": previewCategoryTheme.badgeBg,
                        "--ks-prev-badge-color": previewCategoryTheme.badgeColor,
                      } as CSSProperties
                    }
                  >
                    <div className="ks-interest-preview-top">
                      <span className="ks-interest-preview-bubble" aria-hidden="true">
                        <InterestIcon
                          explicitIconKey={effectivePreviewIconKey}
                          size={21}
                        />
                      </span>
                      <span className="ks-interest-preview-mode">
                        {customIconKey ? "Custom icon" : "Default icon"}
                      </span>
                    </div>

                    <strong className="ks-interest-preview-name">
                      {customName.trim() || "Your new interest"}
                    </strong>

                    <div className="ks-interest-preview-meta">
                      <span className="ks-interest-preview-cat">
                        {customCategory.trim() || "General"}
                      </span>
                      <span className="ks-interest-preview-icon-name">
                        {effectivePreviewIconDef.label}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Optional Icon Picker */}
                <div className="ks-icon-picker">
                  <div className="ks-icon-picker-head">
                    <div>
                      <span className="ks-builder-label">
                        Choose an icon <small>(optional)</small>
                      </span>
                      <p className="ks-icon-picker-hint">
                        {customIconKey
                          ? `Selected: ${effectivePreviewIconDef.label}`
                          : "No icon needed — we automatically match a default icon from your name and category."}
                      </p>
                    </div>
                    {customIconKey && (
                      <button
                        type="button"
                        className="ks-btn ks-btn--secondary ks-btn--compact"
                        onClick={() => setCustomIconKey(null)}
                        disabled={customBusy}
                      >
                        Use default
                      </button>
                    )}
                  </div>

                  <div className="ks-search-wrap ks-icon-search-wrap">
                    <Search size={15} className="ks-search-icon" aria-hidden="true" />
                    <input
                      type="search"
                      className="ks-search-input ks-icon-search-input"
                      value={iconSearch}
                      onChange={(event) => setIconSearch(event.target.value)}
                      placeholder="Search icons (e.g. camera, football, coffee, books)…"
                      aria-label="Search interest icons"
                    />
                    {iconSearch && (
                      <button
                        type="button"
                        className="ks-search-clear"
                        onClick={() => setIconSearch("")}
                        aria-label="Clear icon search"
                      >
                        <X size={14} aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  <div
                    className="ks-icon-groups-bar"
                    role="group"
                    aria-label="Icon categories"
                  >
                    <button
                      type="button"
                      className={`ks-icon-group-tab ${
                        iconGroupFilter === "all" ? "is-active" : ""
                      }`}
                      onClick={() => setIconGroupFilter("all")}
                    >
                      All icons
                    </button>
                    {INTEREST_ICON_GROUPS.map((group) => (
                      <button
                        key={group.id}
                        type="button"
                        className={`ks-icon-group-tab ${
                          iconGroupFilter === group.id ? "is-active" : ""
                        }`}
                        onClick={() => setIconGroupFilter(group.id)}
                      >
                        {group.label}
                      </button>
                    ))}
                  </div>

                  {filteredPickerIcons.length === 0 ? (
                    <p className="ks-icon-picker-empty">
                      No icons match &ldquo;{iconSearch.trim()}&rdquo;. Clear search or keep the automatic default icon.
                    </p>
                  ) : (
                    <div className="ks-icon-grid" role="group" aria-label="Available interest icons">
                      {filteredPickerIcons.map((entry) => {
                        const isPicked = customIconKey === entry.key;
                        const IconComponent = entry.Icon;
                        return (
                          <button
                            key={entry.key}
                            type="button"
                            className={`ks-icon-option ${isPicked ? "is-selected" : ""}`}
                            onClick={() =>
                              setCustomIconKey((prev) =>
                                prev === entry.key ? null : entry.key,
                              )
                            }
                            disabled={customBusy}
                            aria-pressed={isPicked}
                            aria-label={`${entry.label} icon`}
                            title={entry.label}
                          >
                            <span className="ks-icon-option-glyph" aria-hidden="true">
                              <IconComponent size={18} strokeWidth={2} />
                            </span>
                            <span className="ks-icon-option-label">{entry.label}</span>
                            {isPicked && (
                              <span className="ks-icon-option-check" aria-hidden="true">
                                <Check size={11} strokeWidth={3} />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {customError && (
                <div className="ks-alert" role="alert" style={{ marginTop: 12 }}>
                  {customError}
                </div>
              )}

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: 10,
                  marginTop: 16,
                }}
              >
                <button
                  type="button"
                  className="ks-btn ks-btn--secondary"
                  onClick={() => setCustomOpen(false)}
                  disabled={customBusy}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="ks-btn ks-btn--primary"
                  disabled={customBusy}
                >
                  {customBusy ? "Creating…" : "Create interest"}
                </button>
              </div>
            </form>
          )}

          {customNotice && (
            <div
              role="status"
              style={{
                padding: "11px 16px",
                borderRadius: 14,
                background: "#f4fbf7",
                border: "1px solid rgba(28, 107, 71, 0.24)",
                color: "#1a5b3c",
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
                  : "Try another category or create your own custom interest."}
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
          ) : (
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
                    {items.map((interest) => {
                      const on = selectedSet.has(interest.id);
                      const isConfirming = confirmDeleteId === interest.id;
                      const isDeleting = deletingId === interest.id;

                      return (
                        <div className="ks-token-tile-group" key={interest.id}>
                          <button
                            type="button"
                            className={`ks-token-tile ${on ? "is-selected" : ""}`}
                            aria-pressed={on}
                            onClick={(event) =>
                              handleTileClick(interest, event.currentTarget)
                            }
                            disabled={busy || isDeleting || (!interest.isActive && !on)}
                          >
                            {interest.icon ? (
                              <span aria-hidden="true">
                                {interestEmoji(interest.name, interest.category, interest.icon)}
                              </span>
                            ) : (
                              <InterestIcon
                                id={interest.id}
                                name={interest.name}
                                category={interest.category}
                                size={15}
                              />
                            )}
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
                    })}
                  </div>
                </section>
              ))}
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
