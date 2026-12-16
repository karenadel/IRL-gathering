
import { useEffect, useState } from "react";

import { getApiError } from "../../../shared/utils/getErrorMessage";
import { getVenues } from "../services/venueService";

import type { Venue, OutingFormData } from "../types/outing.types";

import CreateVenueForm from "./CreateVenueForm";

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
  const [venues, setVenues] = useState<Venue[]>([]);
  const [selectedVenueCache, setSelectedVenueCache] = useState<Venue | null>(
    null,
  );
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);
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
  };

  const selectedVenue =
    venues.find((venue) => venue.id === formData.venueId) ??
    (selectedVenueCache?.id === formData.venueId ? selectedVenueCache : undefined);

  return (
    <section className="outing-form-step">
      <div className="outing-step-heading">
        <span className="outing-eyebrow">STEP 03 / 07</span>

        <h2>Where are you going?</h2>

        <p>
          Choose a venue for your outing, or add a new one
          if it's not already listed.
        </p>
      </div>

      {showCreateForm ? (
        <CreateVenueForm
          onCreated={handleCreated}
          onCancel={() => setShowCreateForm(false)}
        />
      ) : (
        <>
          <div className="outing-field">
            <label htmlFor="venue-search">Search venues</label>

            <input
              id="venue-search"
              type="text"
              value={search}
              maxLength={150}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by name, area or address..."
            />
          </div>

          {selectedVenue && (
            <div className="outing-selected-venue">
              <span className="outing-selected-venue-label">
                Selected venue
              </span>

              <strong>{selectedVenue.name}</strong>

              {selectedVenue.generalArea && (
                <span>{selectedVenue.generalArea}</span>
              )}

              <span>{selectedVenue.address}</span>
            </div>
          )}

          {isLoading && (
            <p className="outing-feedback">
              Searching venues...
            </p>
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
            <div className="outing-empty-venues">
              <h3>No venues found</h3>

              <p>
                We couldn't find a place matching your search.
                You can add it yourself.
              </p>
            </div>
          )}

          {!isLoading && !error && venues.length > 0 && (
            <div className="outing-venues-list">
              {venues.map((venue) => {
                const isSelected = formData.venueId === venue.id;

                return (
                  <button
                    type="button"
                    key={venue.id}
                    className={`outing-venue-card ${
                      isSelected ? "selected" : ""
                    }`}
                    onClick={() => handleSelect(venue)}
                    aria-pressed={isSelected}
                  >
                    <div className="outing-venue-card-content">
                      <strong>{venue.name}</strong>

                      {venue.generalArea && <span>{venue.generalArea}</span>}

                      <p>{venue.address}</p>
                    </div>

                    {isSelected && (
                      <span className="outing-interest-check">
                        ✓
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

          <button
            type="button"
            className="outing-add-venue-button"
            onClick={() => setShowCreateForm(true)}
          >
            <span>＋</span>
            Can't find your venue? Add a new one
          </button>
        </>
      )}
    </section>
  );
}

export default VenueStep;
