
import { useState, type FormEvent } from "react";

import { createVenue } from "../services/venueService";
import type { Venue } from "../types/outing.types";

interface CreateVenueFormProps {
  onCreated: (venue: Venue) => void;
  onCancel: () => void;
}

function CreateVenueForm({ onCreated, onCancel }: CreateVenueFormProps) {
  const [name, setName] = useState("");
  const [generalArea, setGeneralArea] = useState("");
  const [address, setAddress] = useState("");
  const [locationLink, setLocationLink] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setError("");
    setIsSubmitting(true);

    try {
      const venue = await createVenue({
        name: name.trim(),
        generalArea: generalArea.trim(),
        address: address.trim(),
        ...(locationLink.trim()
          ? { locationLink: locationLink.trim() }
          : {}),
      });

      onCreated(venue);
    } catch {
      setError("We couldn't create this venue. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form className="outing-create-venue" onSubmit={handleSubmit}>
      <div className="outing-create-venue-heading">
        <h3>Add a new venue</h3>

        <p>
          Add the place where your outing will take place.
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
        <label htmlFor="venue-area">General area</label>

        <input
          id="venue-area"
          type="text"
          value={generalArea}
          onChange={(event) => setGeneralArea(event.target.value)}
          placeholder="e.g. Giza"
          required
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
        />
      </div>

      {error && (
        <p className="outing-error-message">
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
          {isSubmitting ? "Creating..." : "Create venue"}
        </button>
      </div>
    </form>
  );
}

export default CreateVenueForm;
