import { INTEREST_ICONS } from "../../interests/utils/interestIcons";
import { useMemo, useState } from "react";
import { Pencil, Sparkles, Trash2 } from "lucide-react";
import AdminPageHeader from "../components/AdminPageHeader";
import CollapsibleSection from "../components/CollapsibleSection";
import ConfirmDialog from "../components/ConfirmDialog";
import DataTable, { type DataTableColumn } from "../components/DataTable";
import { IdentityCell } from "../components/WorkspaceUI";
import Modal from "../components/Modal";
import Notice from "../components/Notice";
import { StatusBadge } from "../components/StatusBadge";
import {
  createAdminInterest,
  deleteAdminInterest,
  setAdminInterestAvailability,
  updateAdminInterest,
} from "../api/admin.api";
import { interestEmoji } from "../../interests/utils/interestCategoryEmoji";
import useInterests from "../hooks/useInterests";
import type { AdminInterest } from "../types/admin.types";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import "../components/admin-workflows.css";
import "./admin-pages.css";
type InterestSourceFilter = "all" | "official" | "custom";
function InterestManagementPage() {
  const { interests, isLoading, isRefreshing, error, refetch } = useInterests();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [source, setSource] = useState<InterestSourceFilter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [newIcon, setNewIcon] = useState<string | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminInterest | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [editTarget, setEditTarget] = useState<AdminInterest | null>(null);
  const [editName, setEditName] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [editIcon, setEditIcon] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<AdminInterest | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);

  function openEdit(interest: AdminInterest) {
    setEditTarget(interest);
    setEditName(interest.name);
    setEditCategory(interest.category ?? "");
    setEditIcon(interest.icon ?? null);
    setEditError(null);
  }
  async function submitEdit() {
    if (!editTarget || editing) return;
    setEditing(true);
    setEditError(null);
    try {
      const updated = await updateAdminInterest(editTarget.id, {
        name: editName.trim(),
        category: editCategory.trim() || null,
        icon: editIcon,
      });
      setNotice(`${updated.name} updated.`);
      setEditTarget(null);
      refetch();
    } catch (error) {
      setEditError(getApiError(error).message);
    } finally {
      setEditing(false);
    }
  }

  async function confirmRemove() {
    if (!removeTarget || removing) return;
    setRemoving(true);
    setRemoveError(null);
    try {
      await deleteAdminInterest(removeTarget.id);
      setNotice(`${removeTarget.name} deleted.`);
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
      await setAdminInterestAvailability(deleteTarget.id, !deleteTarget.isActive);
      setNotice(`${deleteTarget.name} is now ${deleteTarget.isActive ? "inactive" : "active"}.`);
      setDeleteTarget(null);
      setSelectedId(null);
      refetch();
    } catch (error) {
      setDeleteError(getApiError(error).message);
    } finally {
      setDeleting(false);
    }
  }

  async function submitCreate() {
    if (submitting) return;
    setSubmitting(true);
    setCreateError(null);
    try {
      const created = await createAdminInterest(newName.trim(), newCategory.trim(), newIcon ?? interestEmoji(newName, newCategory));
      setNotice(`${created.name} added as an official interest.`);
      setCreateOpen(false);
      setNewName("");
      setNewCategory("");
      setNewIcon(null);
      refetch();
    } catch (error) {
      setCreateError(getApiError(error).message);
    } finally {
      setSubmitting(false);
    }
  }

  const categories = useMemo(
    () =>
      Array.from(
        new Set(
          interests
            .map((interest) => interest.category)
            .filter((value): value is string => Boolean(value))
        )
      ).sort((left, right) => left.localeCompare(right)),
    [interests]
  );

  const filteredInterests = useMemo(() => {
    const query = search.trim().toLowerCase();

    return interests.filter((interest) => {
      const matchesSearch =
        !query ||
        interest.name.toLowerCase().includes(query) ||
        (interest.category ?? "").toLowerCase().includes(query);
      const matchesCategory =
        category === "all" || (interest.category ?? "") === category;
      const matchesSource =
        source === "all" ||
        (source === "custom" ? interest.isCustom : !interest.isCustom);

      return matchesSearch && matchesCategory && matchesSource;
    });
  }, [interests, search, category, source]);

  const selectedInterest =
    filteredInterests.find((interest) => interest.id === selectedId) ??
    interests.find((interest) => interest.id === selectedId) ??
    null;

  const columns: DataTableColumn<AdminInterest>[] = [
    {
      key: "name",
      header: "Interest name",
      width: "36%",
      minWidth: 190,
      render: (interest) => (
        <IdentityCell
          name={interest.name}
          icon={interestEmoji(interest.name, interest.category, interest.icon)}
          secondary={interest.isActive ? "Active" : "Inactive"}
        />
      ),
    },
    {
      key: "category",
      header: "Category",
      width: "22%",
      minWidth: 130,
      render: (interest) => (
        <span className="admin-table__secondary">
          {interest.category ?? "Uncategorized"}
        </span>
      ),
    },
    {
      key: "source",
      header: "Source",
      width: "20%",
      minWidth: 130,
      render: (interest) => (
        <StatusBadge tone={interest.isCustom ? "info" : "neutral"}>
          {interest.isCustom ? "Custom" : "Official"}
        </StatusBadge>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      nowrap: true,
      render: (interest) => (
        <div className="admin-table__actions">
          <button
            type="button"
             className="admin-button admin-button--small admin-table__edit"
             aria-label={`Edit ${interest.name}`}
             title={`Edit ${interest.name}`}
             onClick={() => openEdit(interest)}
           >
             <Pencil size={15} aria-hidden="true" />
          </button>
           <button
             type="button"
             className="admin-button admin-button--small admin-button--danger admin-table__delete"
             aria-label={`Delete ${interest.name}`}
             title={`Delete ${interest.name}`}
             onClick={() => {
               setRemoveError(null);
               setRemoveTarget(interest);
             }}
           >
             <Trash2 size={15} aria-hidden="true" />
           </button>
           <button
             type="button"
             className="admin-button admin-button--small"
             onClick={() => setSelectedId(interest.id)}
          >
            View
          </button>
          <button type="button" className="admin-button admin-button--small"
               onClick={() => { setDeleteError(null); setDeleteTarget(interest); }}>
               {interest.isActive ? "Deactivate" : "Activate"}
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
            Interest <em>management</em>
          </>
        }
        actions={
          <button
            type="button"
            className="admin-button admin-button--primary"
            onClick={() => { setCreateError(null); setCreateOpen(true); }}
          >
            Add official interest
          </button>
        }
      />

      {notice && <Notice tone="success" title="Interest catalog updated">{notice}</Notice>}
      <div className="admin-toolbar">
        <label className="admin-field">
          <span>Search interests</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name or category"
            maxLength={100}
            autoComplete="off"
          />
        </label>

        <label className="admin-field">
          <span>Category</span>
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            <option value="all">All categories</option>
            {categories.map((value) => (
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
              setSource(event.target.value as InterestSourceFilter)
            }
          >
            <option value="all">All sources</option>
            <option value="official">Official</option>
            <option value="custom">Custom</option>
          </select>
        </label>
      </div>

      {error && (
        <Notice tone="error" title="Couldn't load interests">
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
        rows={filteredInterests}
        getRowKey={(interest) => interest.id}
        isLoading={isLoading}
        isRefreshing={isRefreshing}
        caption="Interest catalog"
        emptyTitle={error ? "Interests are unavailable" : "No interests found"}
        emptyMessage={
          error
            ? "Use the retry action above to load the catalog again."
            : "Try a different name, category or source."
        }
      />

      <div className="admin-table-footer">
        <span className="admin-table-meta">
          Showing {filteredInterests.length} of {interests.length} interests
        </span>
      </div>

      {createOpen && (
        <Modal
          title="Add official interest"
          size="lg"
          onClose={() => { if (!submitting) setCreateOpen(false); }}
          footer={
            <>
              <button type="button" className="admin-button" disabled={submitting}
                onClick={() => setCreateOpen(false)}>Cancel</button>
              <button type="submit" form="admin-interest-form"
                className="admin-button admin-button--primary" disabled={submitting}>
                {submitting ? "Adding…" : "Add interest"}
              </button>
            </>
          }
        >
          <form
            id="admin-interest-form"
            className="admin-modal-form"
            onSubmit={(event) => {
              event.preventDefault();
              void submitCreate();
            }}
          >
            <div className="admin-modal-card">
              <div className="admin-modal-card__head">
                <span className="admin-modal-card__icon" aria-hidden="true">
                  <Sparkles size={18} />
                </span>
                <div>
                  <h3>Interest details</h3>
                  <p>Names are matched case-insensitively across official and custom interests.</p>
                </div>
              </div>

              <div className="admin-modal-form__grid">
                <label className="admin-field" htmlFor="admin-interest-name">
                  <span>Name</span>
                  <input id="admin-interest-name" value={newName} required minLength={2}
                    maxLength={100} disabled={submitting} placeholder="Board Games"
                    onChange={(event) => setNewName(event.target.value)} />
                  <span className="admin-field__hint">{newName.trim().length}/100 characters</span>
                </label>
                <label className="admin-field" htmlFor="admin-interest-category">
                  <span>Category (optional)</span>
                  <input id="admin-interest-category" value={newCategory}
                    maxLength={100} disabled={submitting} placeholder="Social"
                    onChange={(event) => setNewCategory(event.target.value)} />
                </label>
              </div>
            </div>

            <fieldset className="interest-icon-picker" disabled={submitting}>
              <legend>Choose an icon</legend>
              <button type="button" className="admin-button admin-button--small" aria-pressed={newIcon === null} onClick={() => setNewIcon(null)}>
                <span aria-hidden="true">{interestEmoji(newName, newCategory)}</span> Suggested for this interest
              </button>
              <div className="interest-icon-picker__grid">
                {INTEREST_ICONS.map((icon, index) => <button type="button" key={icon}
                  className="interest-icon-picker__option" aria-label={`Choose ${icon} icon ${index + 1}`}
                  aria-pressed={newIcon === icon} onClick={() => setNewIcon(icon)}>{icon}</button>)}
              </div>
            </fieldset>

            {createError && <Notice tone="error" title="Couldn't add interest">{createError}</Notice>}

          </form>
        </Modal>
      )}

      {editTarget && (
        <Modal
          title={`Edit ${editTarget.name}`}
          size="lg"
          onClose={() => { if (!editing) setEditTarget(null); }}
          footer={
            <>
              <button type="button" className="admin-button" disabled={editing}
                onClick={() => setEditTarget(null)}>Cancel</button>
              <button type="submit" form="admin-interest-edit-form"
                className="admin-button admin-button--primary" disabled={editing}>
                {editing ? "Saving…" : "Save changes"}
              </button>
            </>
          }
        >
          <form
            id="admin-interest-edit-form"
            className="admin-modal-form"
            onSubmit={(event) => {
              event.preventDefault();
              void submitEdit();
            }}
          >
            <div className="admin-modal-card">
              <div className="admin-modal-card__head">
                <span className="admin-modal-card__icon" aria-hidden="true">
                  <Sparkles size={18} />
                </span>
                <div>
                  <h3>Interest details</h3>
                  <p>Names are matched case-insensitively across official and custom interests.</p>
                </div>
              </div>

              <div className="admin-modal-form__grid">
                <label className="admin-field" htmlFor="admin-interest-edit-name">
                  <span>Name</span>
                  <input id="admin-interest-edit-name" value={editName} required minLength={2}
                    maxLength={100} disabled={editing} placeholder="Board Games"
                    onChange={(event) => setEditName(event.target.value)} />
                  <span className="admin-field__hint">{editName.trim().length}/100 characters</span>
                </label>
                <label className="admin-field" htmlFor="admin-interest-edit-category">
                  <span>Category (optional)</span>
                  <input id="admin-interest-edit-category" value={editCategory}
                    maxLength={100} disabled={editing} placeholder="Social"
                    onChange={(event) => setEditCategory(event.target.value)} />
                </label>
              </div>
            </div>

            <fieldset className="interest-icon-picker" disabled={editing}>
              <legend>Choose an icon</legend>
              <button type="button" className="admin-button admin-button--small" aria-pressed={editIcon === null} onClick={() => setEditIcon(null)}>
                <span aria-hidden="true">{interestEmoji(editName, editCategory)}</span> Suggested for this interest
              </button>
              <div className="interest-icon-picker__grid">
                {INTEREST_ICONS.map((icon, index) => <button type="button" key={icon}
                  className="interest-icon-picker__option" aria-label={`Choose ${icon} icon ${index + 1}`}
                  aria-pressed={editIcon === icon} onClick={() => setEditIcon(icon)}>{icon}</button>)}
              </div>
            </fieldset>

            {editError && <Notice tone="error" title="Couldn't update interest">{editError}</Notice>}
          </form>
        </Modal>
      )}

      {deleteTarget && (
        <ConfirmDialog
           title={`${deleteTarget.isActive ? "Deactivate" : "Activate"} ${deleteTarget.name}?`}
           confirmLabel={`${deleteTarget.isActive ? "Deactivate" : "Activate"} interest`}
           tone={deleteTarget.isActive ? "danger" : "primary"}
          isBusy={deleting}
          error={deleteError}
          onClose={() => { if (!deleting) setDeleteTarget(null); }}
          onConfirm={() => void confirmDelete()}
        >
           <p>{deleteTarget.isActive
             ? "New selections and outings cannot use this interest; existing history stays. You can reactivate it later."
             : "This interest will be available for new selections and outings again."}</p>
        </ConfirmDialog>
      )}

      {removeTarget && (
        <ConfirmDialog
          title={`Delete ${removeTarget.name}?`}
          confirmLabel="Delete interest"
          tone="danger"
          isBusy={removing}
          error={removeError}
          onClose={() => { if (!removing) setRemoveTarget(null); }}
          onConfirm={() => void confirmRemove()}
        >
          <p>
            This permanently removes the interest from the catalog. Interests
            already used by students or outings cannot be deleted; deactivate
            them instead.
          </p>
        </ConfirmDialog>
      )}

      {selectedInterest && (
        <Modal
          title={selectedInterest.name}
          size="lg"
          onClose={() => setSelectedId(null)}
          footer={
            <button
              type="button"
              className="admin-button"
              onClick={() => setSelectedId(null)}
            >
              Close
            </button>
          }
        >
          <div className="admin-detail-head">
            <span className="admin-detail-head__avatar admin-detail-head__avatar--rounded" aria-hidden="true">
              {interestEmoji(selectedInterest.name, selectedInterest.category, selectedInterest.icon)}
            </span>
            <div className="admin-detail-head__meta">
              <strong>{selectedInterest.name}</strong>
              <span>{selectedInterest.category ?? "Uncategorized"}</span>
            </div>
            <div className="admin-badge-row">
              <StatusBadge tone={selectedInterest.isCustom ? "info" : "neutral"}>
                {selectedInterest.isCustom ? "Custom" : "Official"}
              </StatusBadge>
              <StatusBadge tone={selectedInterest.isActive ? "success" : "danger"}>
                {selectedInterest.isActive ? "Active" : "Inactive"}
              </StatusBadge>
            </div>
          </div>

          <CollapsibleSection title="Interest catalog details" defaultOpen>
            <div className="admin-detail-grid">
              <div className="admin-detail">
                <span className="admin-detail__label">Interest name</span>
                <span className="admin-detail__value">
                  {selectedInterest.name}
                </span>
              </div>

              <div className="admin-detail admin-detail--lavender">
                <span className="admin-detail__label">Category</span>
                <span className="admin-detail__value">
                  {selectedInterest.category ?? "Uncategorized"}
                </span>
              </div>

              <div className="admin-detail">
                <span className="admin-detail__label">Source</span>
                <span className="admin-detail__value">
                  <StatusBadge
                    tone={selectedInterest.isCustom ? "info" : "neutral"}
                  >
                    {selectedInterest.isCustom ? "Custom" : "Official"}
                  </StatusBadge>
                </span>
              </div>

              <div className="admin-detail admin-detail--cream">
                <span className="admin-detail__label">Status</span>
                <span className="admin-detail__value">
                  <StatusBadge tone={selectedInterest.isActive ? "success" : "danger"}>
                    {selectedInterest.isActive ? "Active" : "Inactive"}
                  </StatusBadge>
                </span>
              </div>
            </div>
          </CollapsibleSection>
        </Modal>
      )}
    </section>
  );
}

export default InterestManagementPage;
