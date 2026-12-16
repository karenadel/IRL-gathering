import { useMemo, useState } from "react";

import AdminPageHeader from "../components/AdminPageHeader";
import ConfirmDialog from "../components/ConfirmDialog";
import DataTable, { type DataTableColumn } from "../components/DataTable";
import Modal from "../components/Modal";
import Notice from "../components/Notice";
import { StatusBadge } from "../components/StatusBadge";
import {
  createAdminInterest,
  deleteAdminInterest,
  updateAdminInterest,
} from "../api/admin.api";
import useInterests from "../hooks/useInterests";
import type { AdminInterest } from "../types/admin.types";
import { getApiError } from "../../../shared/utils/getErrorMessage";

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
  const [createError, setCreateError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminInterest | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [editTarget, setEditTarget] = useState<AdminInterest | null>(null);
  const [editName, setEditName] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [editError, setEditError] = useState<string | null>(null);
  const [editSubmitting, setEditSubmitting] = useState(false);

  function openEdit(interest: AdminInterest) {
    setEditTarget(interest);
    setEditName(interest.name);
    setEditCategory(interest.category ?? "");
    setEditError(null);
  }

  async function submitEdit() {
    if (!editTarget || editSubmitting) return;
    setEditSubmitting(true);
    setEditError(null);
    try {
      const updated = await updateAdminInterest(editTarget.id, {
        name: editName.trim(),
        category: editCategory.trim() || null,
      });
      setNotice(`${updated.name} was updated.`);
      setEditTarget(null);
      refetch();
    } catch (error) {
      setEditError(getApiError(error).message);
    } finally {
      setEditSubmitting(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteAdminInterest(deleteTarget.id);
      setNotice(`${deleteTarget.name} was deleted.`);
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
      const created = await createAdminInterest(newName.trim(), newCategory.trim());
      setNotice(`${created.name} added as an official interest.`);
      setCreateOpen(false);
      setNewName("");
      setNewCategory("");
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
        <span className="admin-table__primary" title={interest.name}>
          {interest.name}
        </span>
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
            className="admin-button admin-button--small"
            onClick={() => setSelectedId(interest.id)}
          >
            View
          </button>
          <button
            type="button"
            className="admin-button admin-button--small"
            onClick={() => openEdit(interest)}
          >
            Edit
          </button>
          {!interest.isCustom && (
            <button type="button" className="admin-button admin-button--small admin-button--danger"
              onClick={() => { setDeleteError(null); setDeleteTarget(interest); }}>
              Delete
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <section className="admin-page">
      <AdminPageHeader
        title={
          <>
            Interest <em>management</em>
          </>
        }
        description="Review the catalog and add official interests for students and outings."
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

      {notice && <Notice tone="success" title="Interest updated">{notice}</Notice>}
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
          description="Available to students immediately after it is added."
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
          <form id="admin-interest-form" onSubmit={(event) => {
            event.preventDefault();
            void submitCreate();
          }}>
            <label className="admin-field" htmlFor="admin-interest-name">
              <span>Name</span>
              <input id="admin-interest-name" value={newName} required minLength={2}
                maxLength={100} disabled={submitting}
                onChange={(event) => setNewName(event.target.value)} />
            </label>
            <label className="admin-field" htmlFor="admin-interest-category">
              <span>Category (optional)</span>
              <input id="admin-interest-category" value={newCategory}
                maxLength={100} disabled={submitting}
                onChange={(event) => setNewCategory(event.target.value)} />
            </label>
            {createError && <Notice tone="error" title="Couldn't add interest">{createError}</Notice>}
          </form>
        </Modal>
      )}

      {editTarget && (
        <Modal
          title={`Edit ${editTarget.name}`}
          description="Update the interest name or category."
          onClose={() => { if (!editSubmitting) setEditTarget(null); }}
          footer={
            <>
              <button type="button" className="admin-button" disabled={editSubmitting}
                onClick={() => setEditTarget(null)}>Cancel</button>
              <button type="submit" form="admin-interest-edit-form"
                className="admin-button admin-button--primary" disabled={editSubmitting}>
                {editSubmitting ? "Saving…" : "Save changes"}
              </button>
            </>
          }
        >
          <form id="admin-interest-edit-form" onSubmit={(event) => {
            event.preventDefault();
            void submitEdit();
          }}>
            <label className="admin-field" htmlFor="admin-interest-edit-name">
              <span>Name</span>
              <input id="admin-interest-edit-name" value={editName} required minLength={2}
                maxLength={100} disabled={editSubmitting}
                onChange={(event) => setEditName(event.target.value)} />
            </label>
            <label className="admin-field" htmlFor="admin-interest-edit-category">
              <span>Category (optional)</span>
              <input id="admin-interest-edit-category" value={editCategory}
                maxLength={100} disabled={editSubmitting}
                onChange={(event) => setEditCategory(event.target.value)} />
            </label>
            {editError && <Notice tone="error" title="Couldn't update interest">{editError}</Notice>}
          </form>
        </Modal>
      )}

      {deleteTarget && (
        <ConfirmDialog
          title={`Delete ${deleteTarget.name}?`}
          confirmLabel="Delete interest"
          tone="danger"
          isBusy={deleting}
          error={deleteError}
          onClose={() => { if (!deleting) setDeleteTarget(null); }}
          onConfirm={() => void confirmDelete()}
        >
          <p>Only official interests with no student selections or outing history can be deleted. This cannot be undone.</p>
        </ConfirmDialog>
      )}

      {selectedInterest && (
        <Modal
          title={selectedInterest.name}
          description={selectedInterest.category ?? "Uncategorized"}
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
          <div className="admin-detail-grid">
            <div className="admin-detail">
              <span className="admin-detail__label">Interest name</span>
              <span className="admin-detail__value">
                {selectedInterest.name}
              </span>
            </div>

            <div className="admin-detail">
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

            <div className="admin-detail">
              <span className="admin-detail__label">Interest ID</span>
              <span className="admin-detail__value">
                #{selectedInterest.id}
              </span>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}

export default InterestManagementPage;
