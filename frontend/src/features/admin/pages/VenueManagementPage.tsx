import { useMemo, useState } from "react";
import { MapPin, Pencil, Trash2 } from "lucide-react";
import {
  createAdminVenue,
  deleteAdminVenue,
  setAdminVenueAvailability,
  updateAdminVenue,
} from "../api/admin.api";
import AdminPageHeader from "../components/AdminPageHeader";
import CollapsibleSection from "../components/CollapsibleSection";
import ConfirmDialog from "../components/ConfirmDialog";
import DataTable, { type DataTableColumn } from "../components/DataTable";
import { IdentityCell } from "../components/WorkspaceUI";
import Modal from "../components/Modal";
import Notice from "../components/Notice";
import { StatusBadge } from "../components/StatusBadge";
import useVenues from "../hooks/useVenues";
import type { AdminVenue, CreateVenueInput } from "../types/admin.types";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import { getInitials } from "../../../shared/utils/initials";
import { formatAdminDate } from "../utils/formatAdminDate";
import "../components/admin-workflows.css";
import "./admin-pages.css";
interface VenueFormState {
  name: string;
  generalArea: string;
  address: string;
  locationLink: string;
}

const EMPTY_FORM: VenueFormState = {
  name: "",
  generalArea: "",
  address: "",
  locationLink: "",
};

function validateVenueForm(form: VenueFormState): string | null {
  const name = form.name.trim();
  const address = form.address.trim();
  const generalArea = form.generalArea.trim();
  const locationLink = form.locationLink.trim();

  if (name.length === 0) return "Venue name is required.";
  if (name.length > 150) return "Venue name must be 150 characters or fewer.";
  if (address.length === 0) return "Address is required.";
  if (address.length > 500) return "Address must be 500 characters or fewer.";
  if (generalArea.length > 150) {
    return "General area must be 150 characters or fewer.";
  }

  if (locationLink.length > 2048) {
    return "Location link must be 2048 characters or fewer.";
  }

  if (locationLink) {
    try {
      const url = new URL(locationLink);
      if (url.protocol !== "http:" && url.protocol !== "https:") {
        return "Location link must start with http:// or https://.";
      }
    } catch {
      return "Location link must be a valid URL.";
    }
  }

  return null;
}

function VenueManagementPage() {
  const { venues, isLoading, isRefreshing, error, refetch } = useVenues();

  const [search, setSearch] = useState("");
  const [area, setArea] = useState("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editingVenue, setEditingVenue] = useState<AdminVenue | null>(null);
  const [source, setSource] = useState<"all" | "official" | "student">("all");
  const [form, setForm] = useState<VenueFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminVenue | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<AdminVenue | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);

  async function confirmRemove() {
    if (!removeTarget || removing) return;
    setRemoving(true);
    setRemoveError(null);
    try {
      await deleteAdminVenue(removeTarget.id);
      setNotice(`“${removeTarget.name}” was deleted from the venue catalog.`);
      if (selectedId === removeTarget.id) setSelectedId(null);
      setRemoveTarget(null);
      refetch();
    } catch (error) {
      setRemoveError(getApiError(error).message);
    } finally {
      setRemoving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await setAdminVenueAvailability(deleteTarget.id, !deleteTarget.isActive);
      setNotice(`“${deleteTarget.name}” is now ${deleteTarget.isActive ? "inactive" : "active"}.`);
      setSelectedId(null);
      setDeleteTarget(null);
      refetch();
    } catch (error) {
      setDeleteError(getApiError(error).message);
    } finally {
      setDeleting(false);
    }
  }

  const areas = useMemo(
    () =>
      Array.from(
        new Set(
          venues
            .map((venue) => venue.generalArea)
            .filter((value): value is string => Boolean(value))
        )
      ).sort((left, right) => left.localeCompare(right)),
    [venues]
  );

  const filteredVenues = useMemo(() => {
    const query = search.trim().toLowerCase();

    return venues.filter((venue) => {
      const matchesSearch =
        !query ||
        venue.name.toLowerCase().includes(query) ||
        venue.address.toLowerCase().includes(query) ||
        (venue.generalArea ?? "").toLowerCase().includes(query);
      const matchesArea =
        area === "all" || (venue.generalArea ?? "") === area;
      const matchesSource =
        source === "all" ||
        (source === "student"
          ? Boolean(venue.createdByStudentId)
          : !venue.createdByStudentId);

      return matchesSearch && matchesArea && matchesSource;
    });
  }, [venues, search, area, source]);

  const selectedVenue =
    filteredVenues.find((venue) => venue.id === selectedId) ??
    venues.find((venue) => venue.id === selectedId) ??
    null;

  function updateForm(field: keyof VenueFormState, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    setFormError(null);
  }

  function openCreate() {
    setEditingVenue(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setCreateOpen(true);
  }

  function openEdit(venue: AdminVenue) {
    setSelectedId(null);
    setCreateOpen(false);
    setEditingVenue(venue);
    setForm({
      name: venue.name,
      generalArea: venue.generalArea ?? "",
      address: venue.address,
      locationLink: venue.locationLink ?? "",
    });
    setFormError(null);
  }

  function closeCreate() {
    if (isSubmitting) return;

    setCreateOpen(false);
    setEditingVenue(null);
    setFormError(null);
  }

  async function submitCreate() {
    const validationError = validateVenueForm(form);
    if (validationError) {
      setFormError(validationError);
      return;
    }

    const input: CreateVenueInput = {
      name: form.name.trim(),
      address: form.address.trim(),
      ...(form.generalArea.trim()
        ? { generalArea: form.generalArea.trim() }
        : {}),
      ...(form.locationLink.trim()
        ? { locationLink: form.locationLink.trim() }
        : {}),
    };

    setIsSubmitting(true);
    setFormError(null);

    try {
      if (editingVenue) {
        const venue = await updateAdminVenue(editingVenue.id, input);
        setCreateOpen(false);
        setEditingVenue(null);
        setForm(EMPTY_FORM);
        setNotice(`“${venue.name}” was updated in the venue catalog.`);
        refetch();
      } else {
        const venue = await createAdminVenue(input);
        setCreateOpen(false);
        setForm(EMPTY_FORM);
        setNotice(`“${venue.name}” was added to the venue catalog.`);
        refetch();
      }
    } catch (err) {
      setFormError(getApiError(err).message);
    } finally {
      setIsSubmitting(false);
    }
  }

  const columns: DataTableColumn<AdminVenue>[] = [
    {
      key: "name",
      header: "Venue name",
      width: "21%",
      minWidth: 160,
      render: (venue) => (
        <IdentityCell
          name={venue.name}
          secondary={`${venue.generalArea ?? "Area not set"}${!venue.isActive ? " · Inactive" : ""}`}
        />
      ),
    },
    {
      key: "area",
      header: "General area",
      detailOnly: true,
      render: (venue) => (
        <span className="admin-table__secondary">
          {venue.generalArea ?? "—"}
        </span>
      ),
    },
    {
      key: "address",
      header: "Address",
      detailOnly: true,
      render: (venue) => (
        <span className="admin-table__secondary" title={venue.address}>
          {venue.address}
        </span>
      ),
    },
    {
      key: "location",
      header: "Location",
      width: "21%",
      minWidth: 150,
      render: (venue) =>
        venue.locationLink ? (
          <a
            className="admin-link-button"
            href={venue.locationLink}
            target="_blank"
            rel="noreferrer"
          >
            Open location
          </a>
        ) : (
          <span className="admin-table__secondary">—</span>
        ),
    },
    {
      key: "actions",
      header: "Actions",
      nowrap: true,
      render: (venue) => (
        <div className="admin-table__actions">
          <button
            type="button"
            className="admin-button admin-button--small admin-table__edit"
            aria-label={`Edit ${venue.name}`}
            title={`Edit ${venue.name}`}
            onClick={() => openEdit(venue)}
          >
            <Pencil size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="admin-button admin-button--small admin-button--danger admin-table__delete"
            aria-label={`Delete ${venue.name}`}
            title={`Delete ${venue.name}`}
            onClick={() => {
              setRemoveError(null);
              setRemoveTarget(venue);
            }}
          >
            <Trash2 size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="admin-button admin-button--small"
            onClick={() => setSelectedId(venue.id)}
          >
            View
          </button>
           <button type="button" className="admin-button admin-button--small"
             onClick={() => { setDeleteError(null); setDeleteTarget(venue); }}>
             {venue.isActive ? "Deactivate" : "Activate"}
          </button>
        </div>
      ),
    },
  ];

  return (
    <section className="admin-page workspace-page">
      <AdminPageHeader
        title={
          <>
            Venue <em>management</em>
          </>
        }
        actions={
          <button
            type="button"
            className="admin-button admin-button--primary"
            onClick={openCreate}
          >
            Add venue
          </button>
        }
      />

      {notice && (
        <Notice tone="success" title="Venue catalog updated">
          {notice}
        </Notice>
      )}

      <div className="admin-toolbar admin-toolbar--staff">
        <label className="admin-field">
          <span>Search venues</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name, area or address"
            maxLength={150}
            autoComplete="off"
          />
        </label>

        <label className="admin-field">
          <span>General area</span>
          <select value={area} onChange={(event) => setArea(event.target.value)}>
            <option value="all">All areas</option>
            {areas.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>

        <label className="admin-field">
          <span>Source</span>
          <select
            value={source}
            onChange={(event) =>
              setSource(event.target.value as "all" | "official" | "student")
            }
          >
            <option value="all">All sources</option>
            <option value="official">Official</option>
            <option value="student">Student-suggested</option>
          </select>
        </label>
      </div>

      {error && (
        <Notice tone="error" title="Couldn't load venues">
          {error}{" "}
          <button
            type="button"
            className="admin-link-button"
            onClick={() => void refetch()}
          >
            Try again
          </button>
        </Notice>
      )}

      <DataTable
        columns={columns}
        rows={filteredVenues}
        getRowKey={(venue) => venue.id}
        isLoading={isLoading}
        isRefreshing={isRefreshing}
        caption="Venue catalog"
        emptyTitle={error ? "Venues are unavailable" : "No venues found"}
        emptyMessage={
          error
            ? "Use the retry action above to load the catalog again."
            : "Try a different name or general area."
        }
      />

      <div className="admin-table-footer">
        <span className="admin-table-meta">
          Showing {filteredVenues.length} of {venues.length} venues
        </span>
      </div>

      {selectedVenue && (
        <Modal
          title={selectedVenue.name}
          size="lg"
          onClose={() => setSelectedId(null)}
          footer={
            <>
              <button type="button" className="admin-button admin-button--primary" onClick={() => openEdit(selectedVenue)}>
                <Pencil size={16} aria-hidden="true" /> Edit venue
              </button>
              <button
                type="button"
                className="admin-button"
                onClick={() => setSelectedId(null)}
              >
                Close
              </button>
            </>
          }
        >
          <div className="admin-detail-head">
            <span className="admin-detail-head__avatar admin-detail-head__avatar--rounded" aria-hidden="true">
              {getInitials(selectedVenue.name, "VN")}
            </span>
            <div className="admin-detail-head__meta">
              <strong>{selectedVenue.name}</strong>
              <span>{selectedVenue.generalArea ?? selectedVenue.address}</span>
            </div>
            <div className="admin-badge-row">
              <StatusBadge tone={selectedVenue.createdByStudentId ? "info" : "neutral"}>
                {selectedVenue.createdByStudentId ? "Student-suggested" : "Official"}
              </StatusBadge>
              <StatusBadge tone={selectedVenue.isActive ? "success" : "danger"}>
                {selectedVenue.isActive ? "Active" : "Inactive"}
              </StatusBadge>
            </div>
          </div>

          <CollapsibleSection title="Location & catalog details" defaultOpen>
            <div className="admin-detail-grid">
              <div className="admin-detail">
                <span className="admin-detail__label">Venue name</span>
                <span className="admin-detail__value">{selectedVenue.name}</span>
              </div>

              <div className="admin-detail admin-detail--lavender">
                <span className="admin-detail__label">General area</span>
                <span className="admin-detail__value">
                  {selectedVenue.generalArea ?? "—"}
                </span>
              </div>

              <div className="admin-detail admin-detail--full">
                <span className="admin-detail__label">Address</span>
                <span className="admin-detail__value">
                  {selectedVenue.address}
                </span>
              </div>

              <div className="admin-detail admin-detail--full">
                <span className="admin-detail__label">Location link</span>
                <span className="admin-detail__value">
                  {selectedVenue.locationLink ? (
                    <a
                      href={selectedVenue.locationLink}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open location ↗
                    </a>
                  ) : (
                    "—"
                  )}
                </span>
              </div>

              <div className="admin-detail admin-detail--cream">
                <span className="admin-detail__label">Added</span>
                <span className="admin-detail__value">
                  {selectedVenue.createdAt
                    ? formatAdminDate(selectedVenue.createdAt)
                    : "—"}
                </span>
              </div>
            </div>
          </CollapsibleSection>
        </Modal>
      )}

      {(createOpen || editingVenue) && (
        <Modal
          title={editingVenue ? `Edit ${editingVenue.name}` : "Add venue"}
          size="lg"
          onClose={closeCreate}
          footer={
            <>
              <button
                type="button"
                className="admin-button"
                onClick={closeCreate}
                disabled={isSubmitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="admin-venue-form"
                className="admin-button admin-button--primary"
                disabled={isSubmitting}
              >
                {isSubmitting
                  ? editingVenue
                    ? "Saving…"
                    : "Adding…"
                  : editingVenue
                    ? "Save changes"
                    : "Add venue"}
              </button>
            </>
          }
        >
          <Notice
            tone="info"
            title={editingVenue ? "Update shared venue" : "Official shared venue"}
          >
            {editingVenue
              ? "Changes apply to the catalog entry; existing outings keep their recorded venue details."
              : "Added venues become immediately selectable when students propose new outings."}
          </Notice>

          <form
            id="admin-venue-form"
            className="admin-modal-form"
            onSubmit={(event) => {
              event.preventDefault();
              void submitCreate();
            }}
          >
            <div className="admin-modal-card">
              <div className="admin-modal-card__head">
                <span className="admin-modal-card__icon" aria-hidden="true">
                  <MapPin size={18} />
                </span>
                <div>
                  <h3>Venue location</h3>
                  <p>Enter the public name, neighborhood, street address, and optional map link.</p>
                </div>
              </div>

              <div className="admin-modal-form__grid">
                <label className="admin-field" htmlFor="venue-name">
                  <span>Venue name ({form.name.length}/150)</span>
                  <input
                    id="venue-name"
                    value={form.name}
                    onChange={(event) => updateForm("name", event.target.value)}
                    maxLength={150}
                    placeholder="Zamalek Garden Cafe"
                    required
                    disabled={isSubmitting}
                  />
                </label>

                <label className="admin-field" htmlFor="venue-area">
                  <span>General area (optional)</span>
                  <input
                    id="venue-area"
                    value={form.generalArea}
                    onChange={(event) =>
                      updateForm("generalArea", event.target.value)
                    }
                    maxLength={150}
                    placeholder="Zamalek"
                    disabled={isSubmitting}
                  />
                </label>

                <label className="admin-field admin-modal-form__full" htmlFor="venue-address">
                  <span>Address</span>
                  <input
                    id="venue-address"
                    value={form.address}
                    onChange={(event) => updateForm("address", event.target.value)}
                    maxLength={500}
                    placeholder="12 26th of July Corridor, Zamalek"
                    required
                    disabled={isSubmitting}
                  />
                </label>

                <label className="admin-field admin-modal-form__full" htmlFor="venue-link">
                  <span>Location link (optional)</span>
                  <input
                    id="venue-link"
                    type="url"
                    value={form.locationLink}
                    onChange={(event) =>
                      updateForm("locationLink", event.target.value)
                    }
                    maxLength={2048}
                    placeholder="https://maps.example.com/…"
                    disabled={isSubmitting}
                  />
                </label>
              </div>
            </div>

            {formError && <Notice tone="error">{formError}</Notice>}
          </form>
        </Modal>
      )}
      {deleteTarget && (
        <ConfirmDialog
           title={`${deleteTarget.isActive ? "Deactivate" : "Activate"} ${deleteTarget.name}?`}
           confirmLabel={`${deleteTarget.isActive ? "Deactivate" : "Activate"} venue`}
           tone={deleteTarget.isActive ? "danger" : "primary"}
          isBusy={deleting}
          error={deleteError}
          onClose={() => { if (!deleting) setDeleteTarget(null); }}
          onConfirm={() => void confirmDelete()}
        >
           <p>{deleteTarget.isActive
             ? "New outings cannot use this venue; existing outings stay recorded. You can reactivate it later."
             : "This venue will be available for new outings again."}</p>
        </ConfirmDialog>
      )}
      {removeTarget && (
        <ConfirmDialog
          title={`Delete ${removeTarget.name}?`}
          confirmLabel="Delete venue"
          tone="danger"
          isBusy={removing}
          error={removeError}
          onClose={() => { if (!removing) setRemoveTarget(null); }}
          onConfirm={() => void confirmRemove()}
        >
          <p>
            This permanently removes the venue from the catalog. Venues used by
            outings cannot be deleted; deactivate them instead.
          </p>
        </ConfirmDialog>
      )}
    </section>
  );
}

export default VenueManagementPage;
