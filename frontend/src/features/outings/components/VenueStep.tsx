import { useEffect, useRef, useState } from "react";
import { Check, MapPin, Pencil, Plus, Search } from "lucide-react";

import { getApiError } from "../../../shared/utils/getErrorMessage";
import { getVenues, getEditableVenue } from "../services/venueService";
import type { Venue, OutingFormData } from "../types/outing.types";
import CreateVenueForm from "./CreateVenueForm";
import "../../keepsakes/styles/keepsakes.css";
import { VenueOptionsSkeleton } from "../../../shared/components/ContentSkeletons";

interface VenueStepProps {
  formData: OutingFormData;
  onChange: (
    field: keyof OutingFormData,
    value: OutingFormData[keyof OutingFormData],
  ) => void;
  selectionError?: string;
  onSelectName?: (name: string) => void;
}

function VenueStep({
  formData,
  onChange,
  selectionError,
  onSelectName,
}: VenueStepProps) {
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [venues, setVenues] = useState<Venue[]>([]);
  const [selectedVenueCache, setSelectedVenueCache] = useState<Venue | null>(
    null,
  );
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingVenue, setEditingVenue] = useState<Venue | null>(null);
  const [loadingEdit, setLoadingEdit] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const loadVenues = async () => {
      try {
        setIsLoading(true);
        setError("");

        const data = await getVenues(search.trim());

        if (!cancelled) {
          setVenues(data);
        }
      } catch (err) {
        if (!cancelled) {
          const apiError = getApiError(err);
          setError(
            apiError.message || "We couldn't load venues. Please try again.",
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    const timeoutId = window.setTimeout(loadVenues, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [search, retryCount]);

  const handleSelect = (venue: Venue) => {
    setSelectedVenueCache(venue);
    onChange("venueId", venue.id);
    onSelectName?.(venue.name);
  };

  const handleCreated = (venue: Venue) => {
    setVenues((previousVenues) => [
      venue,
      ...previousVenues.filter((item) => item.id !== venue.id),
    ]);

    setSelectedVenueCache(venue);
    onChange("venueId", venue.id);
    onSelectName?.(venue.name);

    setSearch("");
    setShowCreateForm(false);
    setEditingVenue(null);
  };

  const handleChangeVenue = () => {
    setSelectedVenueCache(null);
    onChange("venueId", "");
    onSelectName?.("");
    window.requestAnimationFrame(() => searchInputRef.current?.focus());
  };

  const handleEditVenue = async (venue: Venue) => {
    setLoadingEdit(true);
    setError("");
    try {
      setEditingVenue(await getEditableVenue(venue.id));
    } catch (err) {
      setError(getApiError(err).message || "We couldn't open this venue.");
    } finally {
      setLoadingEdit(false);
    }
  };

  const selectedVenue =
    venues.find((venue) => venue.id === formData.venueId) ??
    (selectedVenueCache?.id === formData.venueId ? selectedVenueCache : undefined);

  return (
    <section
      className={`outing-form-step ${selectionError ? "has-error-section" : ""}`}
      data-field="venueId"
    >
      <div className="outing-step-heading">
        <span className="outing-eyebrow outing-eyebrow--peach">
          STATION 03 / 07 · DESTINATION
        </span>

        <h2>Where are you going?</h2>

        <p>
          Pick an approved spot from the venue catalog, or add a new place if
          it&apos;s not listed yet.
        </p>
      </div>

      {showCreateForm || editingVenue ? (
        <CreateVenueForm
          key={editingVenue?.id ?? "new"}
          initialVenue={editingVenue ?? undefined}
          onCreated={handleCreated}
          onCancel={() => { setShowCreateForm(false); setEditingVenue(null); }}
        />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {selectedVenue && (
            <div className="ks-destination-ticket" key={selectedVenue.id}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <span
                  aria-hidden="true"
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: "50%",
                    background: "rgba(244, 183, 210, 0.24)",
                    border: "1px solid rgba(244, 183, 210, 0.42)",
                    color: "#ffd6e8",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <MapPin size={18} />
                </span>
                <div>
                  <span
                    style={{
                      display: "block",
                      fontSize: 11,
                      fontWeight: 700,
                      letterSpacing: "0.09em",
                      textTransform: "uppercase",
                      color: "#ffcfe4",
                    }}
                  >
                    Destination ticket
                  </span>
                  <strong
                    style={{
                      fontFamily: "var(--font-display)",
                      fontSize: 22,
                      color: "#fff8eb",
                    }}
                  >
                    {selectedVenue.name}
                  </strong>
                  {selectedVenue.generalArea && (
                    <span
                      style={{
                        display: "block",
                        fontSize: 13,
                        color: "rgba(255, 244, 222, 0.92)",
                      }}
                    >
                      {selectedVenue.generalArea}
                    </span>
                  )}
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                {selectedVenue.canEdit && (
                  <button
                    type="button"
                    className="ks-btn ks-btn--ghost-light ks-btn--compact"
                    aria-label={`Edit ${selectedVenue.name}`}
                    title="Edit venue"
                    disabled={loadingEdit}
                    onClick={() => void handleEditVenue(selectedVenue)}
                  >
                    <Pencil size={16} aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  className="ks-btn ks-btn--ghost-light ks-btn--compact"
                  onClick={handleChangeVenue}
                  disabled={loadingEdit}
                >
                  Change
                </button>
              </div>
            </div>
          )}

          <div className="ks-search-wrap">
            <Search size={16} className="ks-search-icon" aria-hidden="true" />
            <input
              ref={searchInputRef}
              id="venue-search"
              type="text"
              className="ks-search-input"
              value={search}
              maxLength={150}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by venue name or general area…"
              aria-label="Search venues"
              aria-invalid={Boolean(selectionError)}
            />
          </div>

          {isLoading && (
            <VenueOptionsSkeleton />
          )}

          {error && (
            <div className="outing-error" role="alert">
              <p>{error}</p>

              <button
                type="button"
                className="outing-button outing-button-secondary"
                onClick={() => setRetryCount((count) => count + 1)}
              >
                Retry
              </button>
            </div>
          )}

          {!isLoading && !error && venues.length === 0 && (
            <div className="ks-empty-card" style={{ padding: "24px 20px" }}>
              <h3>No matching places yet</h3>
              <p>
                Try another search or add a new venue so everyone knows where to
                meet.
              </p>
            </div>
          )}

          {!isLoading && !error && venues.length > 0 && (
            <div className="ks-place-tags">
              {venues.map((venue) => {
                const isSelected = formData.venueId === venue.id;

                return (
                  <button
                    type="button"
                    key={venue.id}
                    className={`ks-place-tag ${isSelected ? "selected" : ""}`}
                    onClick={() => handleSelect(venue)}
                    aria-pressed={isSelected}
                  >
                    <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
                      <MapPin
                        size={16}
                        style={{ color: "var(--text-accent, #783b59)", marginTop: 2, flexShrink: 0 }}
                        aria-hidden="true"
                      />
                      <div>
                        <strong style={{ display: "block", fontSize: 14 }}>
                          {venue.name}
                        </strong>
                        <span style={{ fontSize: 12.5, color: "var(--text-muted, #6c4d5e)" }}>
                          {venue.generalArea || "Cairo area"}
                        </span>
                      </div>
                    </div>

                    {isSelected && (
                      <span
                        aria-hidden="true"
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: "50%",
                          background: "var(--btn-solid-bg, #482039)",
                          color: "var(--btn-solid-text, #fff4de)",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        <Check size={14} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {selectionError && (
            <p className="outing-field-error outing-audience-error" role="alert">
              {selectionError}
            </p>
          )}

          <div>
            <button
              type="button"
              className="ks-add-tile"
              onClick={() => setShowCreateForm(true)}
            >
              <Plus size={16} aria-hidden="true" />
              Can&apos;t find your venue? Add a new one
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

export default VenueStep;
