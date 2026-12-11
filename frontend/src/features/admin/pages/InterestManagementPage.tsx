import { useMemo, useState } from "react";

import AdminPageHeader from "../components/AdminPageHeader";
import BackendSupportNotice from "../components/BackendSupportNotice";
import ConfirmDialog from "../components/ConfirmDialog";
import DataTable, { type DataTableColumn } from "../components/DataTable";
import Modal from "../components/Modal";
import Notice from "../components/Notice";
import { StatusBadge } from "../components/StatusBadge";
import { createAdminInterest, deleteAdminInterest } from "../api/admin.api";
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
      render: (interest) => (
        <span className="admin-table__primary" title={interest.name}>
          {interest.name}
        </span>
      ),
    },
    {
      key: "category",
      header: "Category",
      render: (interest) => (
        <span className="admin-table__secondary">
          {interest.category ?? "Uncategorized"}
        </span>
      ),
    },
    {
      key: "source",
      header: "Source",
      render: (interest) => (
        <StatusBadge tone={interest.isCustom ? "info" : "neutral"}>
          {interest.isCustom ? "Custom" : "Official"}
        </StatusBadge>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (interest) => (
        <div className="admin-table__actions">
          <button
            type="button"
            className="admin-button admin-button--small"
            onClick={() => setSelectedId(interest.id)}
          >
            View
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

      {notice && <Notice tone="success" title="Interest added">{notice}</Notice>}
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

      <p className="admin-table-hint">
        Showing {filteredInterests.length} of {interests.length} interests. The
        catalog endpoint returns every interest without pagination.
      </p>

      <BackendSupportNotice
        title="Other catalog changes are not available"
        items={[
          "Edit an interest name or category.",
          "Delete a student-created custom interest as an administrator.",
        ]}
      >
        <p>
          Unused official interests can be deleted here. Students manage their
          own custom interests; there is no approval queue.
        </p>
      </BackendSupportNotice>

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
          description={
            selectedInterest.category ?? "Interest without a category"
          }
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

          <Notice tone="info" title="Availability is not modelled">
            The catalog does not currently distinguish approval from
            availability, so this detail view cannot show whether students can
            select the interest.
          </Notice>
        </Modal>
      )}
    </section>
  );
}

export default InterestManagementPage;
