import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Check, Search, Sparkles, X } from "lucide-react";

import { interestEmoji } from "../../interests/utils/interestCategoryEmoji";

import { getApiError } from "../../../shared/utils/getErrorMessage";
import { InterestCardSkeleton } from "../../../shared/components/Skeleton";
import { getInterests as getSharedInterests } from "../../interests/api/interests.api";
import {
  InterestIcon,
  resolveCategoryTheme,
} from "../../interests/utils/interestIcons.tsx";
import type { Interest, OutingFormData } from "../types/outing.types";

interface InterestStepProps {
  formData: OutingFormData;
  onChange: (
    field: keyof OutingFormData,
    value: OutingFormData[keyof OutingFormData],
  ) => void;
  selectionError?: string;
  onSelectName?: (name: string) => void;
  preserveInterestId?: string;
}

function InterestStep({
  formData,
  onChange,
  selectionError,
  onSelectName,
  preserveInterestId,
}: InterestStepProps) {
  const [interests, setInterests] = useState<Interest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");

  useEffect(() => {
    let cancelled = false;

    const loadInterests = async () => {
      try {
        setIsLoading(true);
        setError("");

        const catalog = await getSharedInterests();
        const mapped: Interest[] = catalog
          .filter(
            (item) =>
              item.isActive ||
              String(item.id) === preserveInterestId ||
              String(item.id) === formData.interestId,
          )
          .map((item) => ({
            id: String(item.id),
            name: item.name,
            icon: item.icon,
            category: item.category,
            isCustom: item.isCustom,
          }));

        if (!cancelled) {
          setInterests(mapped);
        }
      } catch (err) {
        if (!cancelled) {
          const apiError = getApiError(err);
          setError(
            apiError.message ||
              "We couldn't load interests. Please try again.",
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void loadInterests();

    return () => {
      cancelled = true;
    };
  }, [retryCount, preserveInterestId, formData.interestId]);

  const categories = useMemo(() => {
    const unique = new Set<string>();
    for (const item of interests) {
      unique.add(item.category?.trim() || "Other");
    }
    return [...unique].sort((a, b) => {
      if (a === "Other") return 1;
      if (b === "Other") return -1;
      return a.localeCompare(b);
    });
  }, [interests]);

  const filteredInterests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return interests.filter((interest) => {
      const cat = interest.category?.trim() || "Other";
      if (selectedCategory !== "all" && cat !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        interest.name.toLowerCase().includes(q) ||
        cat.toLowerCase().includes(q)
      );
    });
  }, [interests, search, selectedCategory]);

  const handleSelect = (interest: Interest) => {
    onChange("interestId", interest.id);
    onSelectName?.(interest.name);
  };

  return (
    <section
      className="outing-form-step"
      data-field="interestId"
      id="outing-field-interest"
    >
      <div className="outing-step-heading">
        <span className="outing-eyebrow outing-eyebrow--pink">
          STATION 02 / 07 · THE VIBE
        </span>

        <h2>What brings everyone together?</h2>

        <p>
          Choose the single main interest for your outing. Students with this
          interest on their shelf will spot your gathering first.
        </p>
      </div>

      {isLoading && (
        <div className="outing-interests-grid" role="status" aria-label="Loading interests">
          {Array.from({ length: 6 }, (_, index) => (
            <InterestCardSkeleton key={index} />
          ))}
        </div>
      )}

      {error && (
        <div className="outing-error" role="alert">
          <p>{error}</p>

          <button
            type="button"
            className="outing-button outing-button-secondary"
            onClick={() => setRetryCount((count) => count + 1)}
          >
            Try again
          </button>
        </div>
      )}

      {!isLoading && !error && interests.length === 0 && (
        <div className="outing-empty-venues">
          <h3>No interests are available yet</h3>
          <p>Interests will appear here as soon as they are added to the catalog.</p>
        </div>
      )}

      {!isLoading && !error && interests.length > 0 && (
        <>
          <div className="outing-interest-toolbar">
            <div className="outing-search-pill">
              <Search size={16} className="outing-search-pill-icon" aria-hidden="true" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Filter interests by name or vibe…"
                aria-label="Filter interests"
              />
              {search && (
                <button
                  type="button"
                  className="outing-search-clear"
                  onClick={() => setSearch("")}
                  aria-label="Clear interest search"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              )}
            </div>

            {categories.length > 1 && (
              <div
                className="outing-category-pills"
                role="group"
                aria-label="Filter interests by category"
              >
                <button
                  type="button"
                  className={`outing-category-pill ${
                    selectedCategory === "all" ? "is-active" : ""
                  }`}
                  onClick={() => setSelectedCategory("all")}
                >
                  <Sparkles size={13} aria-hidden="true" />
                  <span>All ({interests.length})</span>
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`outing-category-pill ${
                      selectedCategory === cat ? "is-active" : ""
                    }`}
                    onClick={() => setSelectedCategory(cat)}
                  >
                    <span>{cat}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {filteredInterests.length === 0 ? (
            <div className="outing-empty-venues">
              <h3>No interests match &ldquo;{search.trim()}&rdquo;</h3>
              <p>Try clearing your filter to browse all interests.</p>
              <button
                type="button"
                className="outing-button outing-button-secondary"
                style={{ marginTop: 14 }}
                onClick={() => {
                  setSearch("");
                  setSelectedCategory("all");
                }}
              >
                Show all interests
              </button>
            </div>
          ) : (
            <div className="outing-interests-grid">
              {filteredInterests.map((interest, index) => {
                const isSelected = formData.interestId === interest.id;
                const theme = resolveCategoryTheme(interest.category);
                const categoryText = interest.category?.trim() || "General";

                const cardStyle = {
                  "--card-surface": theme.surfaceBg,
                  "--card-selected-bg": theme.selectedBg,
                  "--card-border": theme.borderColor,
                  "--card-selected-border": theme.selectedBorder,
                  "--bubble-bg": theme.bubbleBg,
                  "--bubble-color": theme.bubbleColor,
                  "--badge-bg": theme.badgeBg,
                  "--badge-color": theme.badgeColor,
                  "--stagger-delay": `${Math.min(index, 11) * 28}ms`,
                } as CSSProperties;

                return (
                  <button
                    type="button"
                    key={interest.id}
                    id={index === 0 ? "outing-interest-first" : undefined}
                    className={`outing-interest-card ${
                      isSelected ? "selected" : ""
                    } ${selectionError && !formData.interestId ? "has-error" : ""}`}
                    style={cardStyle}
                    onClick={() => handleSelect(interest)}
                    aria-pressed={isSelected}
                  >
                    <div className="outing-interest-card-top">
                      <span className="outing-interest-bubble" aria-hidden="true">
                        {interest.icon ? (
                          <span>
                            {interestEmoji(
                              interest.name,
                              interest.category,
                              interest.icon,
                            )}
                          </span>
                        ) : (
                          <InterestIcon
                            id={interest.id}
                            name={interest.name}
                            category={interest.category}
                            size={20}
                            strokeWidth={2}
                          />
                        )}
                      </span>

                      <span
                        className={`outing-interest-check ${
                          isSelected ? "is-checked" : ""
                        }`}
                        aria-hidden="true"
                      >
                        {isSelected ? <Check size={14} strokeWidth={3} /> : null}
                      </span>
                    </div>

                    <span className="outing-interest-name">{interest.name}</span>

                    <div className="outing-interest-meta">
                      <span className="outing-interest-category">
                        {categoryText}
                      </span>
                      {interest.isCustom && (
                        <span className="outing-interest-custom-tag">
                          Custom
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}

      {selectionError && (
        <p className="outing-field-error outing-audience-error" role="alert">
          {selectionError}
        </p>
      )}
    </section>
  );
}

export default InterestStep;
