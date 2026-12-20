
import { useState, type FormEvent } from "react";

import { getApiError } from "../../../shared/utils/getErrorMessage";
import { createVenue, updateVenue } from "../services/venueService";
import type { Venue } from "../types/outing.types";

interface CreateVenueFormProps {
  initialVenue?: Venue;
  onCreated: (venue: Venue) => void;
  onCancel: () => void;
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function CreateVenueForm({ onCreated, onCancel, initialVenue }: CreateVenueFormProps) {
  const [name, setName] = useState(initialVenue?.name ?? "");
  const [generalArea, setGeneralArea] = useState(initialVenue?.generalArea ?? "");
  const [address, setAddress] = useState(initialVenue?.address ?? "");
  const [locationLink, setLocationLink] = useState(initialVenue?.locationLink ?? "");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const trimmedName = name.trim();
    const trimmedArea = generalArea.trim();
    const trimmedAddress = address.trim();
    const trimmedLink = locationLink.trim();

    if (!trimmedName) {
      setError("Please enter a venue name.");
      return;
    }

    if (trimmedName.length > 150) {
      setError("Venue name cannot exceed 150 characters.");
      return;
    }

    if (trimmedArea.length > 150) {
      setError("General area cannot exceed 150 characters.");
      return;
    }

    if (!trimmedAddress) {
      setError("Please enter the venue address.");
      return;
    }

    if (trimmedAddress.length > 500) {
      setError("Address cannot exceed 500 characters.");
      return;
    }

    if (trimmedLink) {
      if (trimmedLink.length > 2048 || !isValidHttpUrl(trimmedLink)) {
        setError("Location link must be a valid HTTP or HTTPS URL.");
        return;
      }
    }

    setError("");
    setIsSubmitting(true);

    try {
      const payload = {
        name: trimmedName,
        ...(trimmedArea ? { generalArea: trimmedArea } : {}),
        address: trimmedAddress,
        ...(trimmedLink ? { locationLink: trimmedLink } : {}),
      };
      const venue = initialVenue
        ? await updateVenue(initialVenue.id, payload)
        : await createVenue(payload);

      onCreated(venue);
    } catch (err) {
      const apiError = getApiError(err);
      if (apiError.status === 409) {
        setError(
          apiError.message || "A venue with this name and address already exists.",
        );
      } else {
        setError(
          apiError.message || "We couldn't save this venue. Please try again.",
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form className="outing-create-venue" onSubmit={handleSubmit}>
      <div className="outing-create-venue-heading">
        <h3>{initialVenue ? "Edit venue" : "Add a new venue"}</h3>

        <p>
          {initialVenue ? "Update your venue details." : "Add the place where your outing will take place."}
        </p>
      </div>

      <div className="outing-field">
        <label htmlFor="venue-name">Venue name</label>

        <input
          id="venue-name"
          type="text"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="e.g. Cairo University Garden"
          required
          maxLength={150}
        />
      </div>

      <div className="outing-field">
        <label htmlFor="venue-area">
          General area <span className="outing-optional">(optional)</span>
        </label>

        <input
          id="venue-area"
          type="text"
          value={generalArea}
          onChange={(event) => setGeneralArea(event.target.value)}
          placeholder="e.g. Giza"
          maxLength={150}
        />
      </div>

      <div className="outing-field">
        <label htmlFor="venue-address">Address</label>

        <textarea
          id="venue-address"
          value={address}
          onChange={(event) => setAddress(event.target.value)}
          placeholder="Enter the full venue address"
          required
          rows={3}
          maxLength={500}
        />
      </div>

      <div className="outing-field">
        <label htmlFor="venue-location-link">
          Google Maps link <span className="outing-optional">(optional)</span>
        </label>

        <input
          id="venue-location-link"
          type="url"
          value={locationLink}
          onChange={(event) => setLocationLink(event.target.value)}
          placeholder="https://maps.google.com/..."
          maxLength={2048}
        />
      </div>

      {error && (
        <p className="outing-error-message" role="alert">
          {error}
        </p>
      )}

      <div className="outing-create-venue-actions">
        <button
          type="button"
          className="outing-button outing-button-secondary"
          onClick={onCancel}
          disabled={isSubmitting}
        >
          Back to venues
        </button>

        <button
          type="submit"
          className="outing-button outing-button-primary"
          disabled={isSubmitting}
        >
          {isSubmitting ? "Saving..." : initialVenue ? "Save changes" : "Create venue"}
        </button>
      </div>
    </form>
  );
}

export default CreateVenueForm;
