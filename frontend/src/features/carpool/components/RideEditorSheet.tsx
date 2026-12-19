import { useEffect, useState, type FormEvent } from "react";
import { Car, Clock, MapPin, Users, X } from "lucide-react";

import { getApiError } from "../../../shared/utils/getErrorMessage";
import { createCarpoolRide, updateCarpoolRide } from "../services/carpoolService";
import type { CarpoolRide } from "../types/carpool.types";
import "../../keepsakes/styles/keepsakes.css";

interface RideEditorSheetProps {
  mode: "create" | "edit";
  outingId: string;
  outingTitle: string;
  outingEndAt: string;
  driverName: string;
  initialRide?: CarpoolRide;
  onClose: () => void;
  onSaved: (message: string) => Promise<void> | void;
}

function toLocalDateTimeInput(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function RideEditorSheet({
  mode,
  outingId,
  outingTitle,
  outingEndAt,
  driverName,
  initialRide,
  onClose,
  onSaved,
}: RideEditorSheetProps) {
  const [departureArea, setDepartureArea] = useState(
    initialRide?.departureArea ?? "",
  );
  const [departureAt, setDepartureAt] = useState(
    initialRide ? toLocalDateTimeInput(initialRide.departureAt) : "",
  );
  const [seatCapacity, setSeatCapacity] = useState(
    initialRide ? String(initialRide.seatCapacity) : "3",
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [busy, onClose]);

  const parsedSeats = Number(seatCapacity);
  const validSeats = Number.isInteger(parsedSeats) && parsedSeats >= 1 ? parsedSeats : 1;
  const parsedDate = departureAt ? new Date(departureAt) : null;
  const hasValidDate = Boolean(parsedDate && !Number.isNaN(parsedDate.getTime()));

  const previewTime = hasValidDate && parsedDate
    ? parsedDate.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
    : "—:—";
  const previewDate = hasValidDate && parsedDate
    ? parsedDate.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })
    : "Choose departure time";

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;

    const trimmedArea = departureArea.trim();
    if (!trimmedArea || trimmedArea.length > 150) {
      setError("Departure area must be between 1 and 150 characters.");
      return;
    }

    if (!departureAt) {
      setError("Please select a departure date and time.");
      return;
    }

    const departureDate = new Date(departureAt);
    if (Number.isNaN(departureDate.getTime())) {
      setError("Please enter a valid departure date and time.");
      return;
    }

    if (departureDate.getTime() <= Date.now()) {
      setError("Departure time must be in the future.");
      return;
    }

    const endMs = new Date(outingEndAt).getTime();
    if (!Number.isNaN(endMs) && departureDate.getTime() > endMs - 2 * 60 * 60 * 1000) {
      setError("Ride must depart at least two hours before the outing ends.");
      return;
    }

    if (!Number.isInteger(parsedSeats) || parsedSeats < 1) {
      setError("Passenger seat capacity must be at least 1.");
      return;
    }

    if (
      mode === "edit" &&
      initialRide &&
      parsedSeats < initialRide.acceptedPassengers
    ) {
      setError(
        `Capacity cannot be lower than your ${initialRide.acceptedPassengers} accepted passenger(s).`,
      );
      return;
    }

    setBusy(true);
    setError("");

    try {
      if (mode === "edit" && initialRide) {
        await updateCarpoolRide(outingId, initialRide.id, {
          departureArea: trimmedArea,
          departureAt: departureDate.toISOString(),
          seatCapacity: parsedSeats,
        });
        await onSaved("Your ride details have been updated.");
      } else {
        await createCarpoolRide(outingId, {
          departureArea: trimmedArea,
          departureAt: departureDate.toISOString(),
          seatCapacity: parsedSeats,
        });
        await onSaved("Your carpool ride is now open for requests.");
      }
      onClose();
    } catch (err) {
      setError(getApiError(err).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="ks-sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ride-sheet-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !busy) {
          onClose();
        }
      }}
    >
      <div className="ks-sheet-panel">
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <div>
            <span className="ks-journey-mark" style={{ marginBottom: 4 }}>
              <span className="ks-journey-thread" aria-hidden="true">
                <span />
              </span>
              <span>{mode === "edit" ? "EDIT RIDE" : "GOING TOGETHER"}</span>
            </span>
            <h2
              id="ride-sheet-title"
              style={{
                margin: 0,
                fontFamily: "var(--font-display)",
                fontSize: 28,
                color: "var(--ks-deep-plum)",
              }}
            >
              {mode === "edit" ? "Update your ride stub" : "Offer a ride"}
            </h2>
            <p style={{ margin: "4px 0 0", fontSize: 13.5, color: "var(--ks-muted)" }}>
              {outingTitle}
            </p>
          </div>

          <button
            type="button"
            className="ks-btn ks-btn--secondary ks-btn--compact"
            onClick={onClose}
            disabled={busy}
            aria-label="Close panel"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        {/* Live Boarding Ticket Preview */}
        <div className="ks-stub ks-stub--offered" aria-label="Live ride ticket preview">
          <div className="ks-stub__context">
            <span>Live ticket preview</span>
            <span className="ks-stamp ks-stamp--open">OPEN</span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "135px 1fr", padding: 16, gap: 14 }}>
            <div style={{ borderRight: "1.5px dashed var(--border-light, rgba(120, 59, 89, 0.24))", paddingRight: 12 }}>
              <div className="ks-stub__time" style={{ fontSize: 24 }}>{previewTime}</div>
              <div className="ks-stub__date">{previewDate}</div>
              <div className="ks-stub__area" style={{ marginTop: 8, fontSize: 12.5 }}>
                <MapPin size={13} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{departureArea.trim() || "Meeting pickup area"}</span>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 10 }}>
              <div className="ks-role-pill ks-role-pill--driver" style={{ alignSelf: "flex-start" }}>
                <Car size={13} aria-hidden="true" />
                <span>You&apos;re driving · {driverName}</span>
              </div>

              <div className="ks-route" aria-hidden="true">
                <span className="ks-route__node" />
                <div className="ks-route__track">
                  <span className="ks-route__car">
                    <Car size={12} />
                  </span>
                </div>
                <span className="ks-route__node ks-route__node--end" />
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, color: "var(--ks-muted)" }}>
                <Users size={14} aria-hidden="true" />
                <span>
                  {validSeats} passenger {validSeats === 1 ? "seat" : "seats"} (excludes driver)
                </span>
              </div>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="ks-field">
            <label htmlFor="ride-departure-area">Departure area</label>
            <input
              id="ride-departure-area"
              type="text"
              value={departureArea}
              maxLength={150}
              onChange={(event) => {
                setError("");
                setDepartureArea(event.target.value);
              }}
              placeholder="e.g. Maadi Degla — Main Square"
              disabled={busy}
              required
            />
          </div>

          <div className="ks-field">
            <label htmlFor="ride-departure-at">
              <Clock size={12} style={{ marginRight: 5, verticalAlign: "middle" }} />
              Departure date &amp; time
            </label>
            <input
              id="ride-departure-at"
              type="datetime-local"
              value={departureAt}
              onChange={(event) => {
                setError("");
                setDepartureAt(event.target.value);
              }}
              disabled={busy}
              required
            />
            <span style={{ fontSize: 12, color: "var(--ks-muted)" }}>
              Must be in the future and at least 2 hours before the outing ends.
            </span>
          </div>

          <div className="ks-field">
            <label htmlFor="ride-seat-capacity">Passenger seat capacity</label>
            <input
              id="ride-seat-capacity"
              type="number"
              min={Math.max(1, initialRide?.acceptedPassengers ?? 1)}
              step={1}
              value={seatCapacity}
              onChange={(event) => {
                setError("");
                setSeatCapacity(event.target.value);
              }}
              disabled={busy}
              required
            />
            <span style={{ fontSize: 12, color: "var(--ks-muted)" }}>
              Number of passenger seats only (excludes you as driver).
            </span>
          </div>

          {error && (
            <div className="ks-alert" role="alert">
              {error}
            </div>
          )}

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 6 }}>
            <button
              type="button"
              className="ks-btn ks-btn--secondary"
              onClick={onClose}
              disabled={busy}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="ks-btn ks-btn--primary"
              disabled={busy}
            >
              {busy
                ? mode === "edit"
                  ? "Saving…"
                  : "Publishing…"
                : mode === "edit"
                  ? "Save ride"
                  : "Offer ride"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default RideEditorSheet;
