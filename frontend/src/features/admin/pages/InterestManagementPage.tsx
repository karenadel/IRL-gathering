import { useMemo, useState } from "react";
import { Sparkles } from "lucide-react";

import AdminPageHeader from "../components/AdminPageHeader";
import CollapsibleSection from "../components/CollapsibleSection";
import ConfirmDialog from "../components/ConfirmDialog";
import DataTable, { type DataTableColumn } from "../components/DataTable";
import Modal from "../components/Modal";
import Notice from "../components/Notice";
import { StatusBadge } from "../components/StatusBadge";
import { createAdminInterest, setAdminInterestAvailability } from "../api/admin.api";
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
          {interest.name}{!interest.isActive && " · Inactive"}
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
          <button type="button" className="admin-button admin-button--small"
               onClick={() => { setDeleteError(null); setDeleteTarget(interest); }}>
               {interest.isActive ? "Deactivate" : "Activate"}
            </button>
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
          description="Available to students immediately after it is added."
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
          <Notice tone="info" title="Visible in student discovery & onboarding">
            Official interests appear across outing creation and onboarding immediately.
          </Notice>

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

            {createError && <Notice tone="error" title="Couldn't add interest">{createError}</Notice>}

            <section className="admin-preview-card admin-preview-card--lavender">
              <span className="admin-preview-card__eyebrow">Catalog preview</span>
              <h3>
                <span aria-hidden="true" style={{ marginRight: 8 }}>
                  {interestEmoji(newName.trim(), newCategory.trim() || null)}
                </span>
                {newName.trim() || "New official interest"}
              </h3>
              <dl className="admin-preview-facts">
                <div className="admin-preview-fact">
                  <dt>Source</dt>
                  <dd>Official</dd>
                </div>
                <div className="admin-preview-fact">
                  <dt>Category</dt>
                  <dd>{newCategory.trim() || "Uncategorized"}</dd>
                </div>
              </dl>
            </section>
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

      {selectedInterest && (
        <Modal
          title={selectedInterest.name}
          description={selectedInterest.category ?? "Uncategorized"}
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
              {interestEmoji(selectedInterest.name, selectedInterest.category)}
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
                <span className="admin-detail__label">Interest ID</span>
                <span className="admin-detail__value">
                  #{selectedInterest.id}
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
