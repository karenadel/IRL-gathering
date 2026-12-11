import { useMemo, useState } from "react";

import AdminPageHeader from "../components/AdminPageHeader";
import BackendSupportNotice from "../components/BackendSupportNotice";
import DataTable, { type DataTableColumn } from "../components/DataTable";
import Modal from "../components/Modal";
import Notice from "../components/Notice";
import { StatusBadge } from "../components/StatusBadge";
import useInterests from "../hooks/useInterests";
import type { AdminInterest } from "../types/admin.types";

import "./admin-pages.css";

type InterestSourceFilter = "all" | "official" | "custom";

function InterestManagementPage() {
  const { interests, isLoading, isRefreshing, error, refetch } = useInterests();

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [source, setSource] = useState<InterestSourceFilter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);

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
        description="Review the interest catalog used by students and outings. Catalog changes require additional backend endpoints."
      />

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
        title="Interest catalog is read-only"
        items={[
          "Create a new interest.",
          "Edit an interest name or category.",
          "Deactivate an interest or hide it from student selection.",
          "Filter by approval or availability status.",
        ]}
      >
        <p>
          The current schema has no approval-status or availability field for
          interests, and no administrator interest-management endpoints. This
          page therefore lists the real catalog without inventing those states.
        </p>
      </BackendSupportNotice>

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
