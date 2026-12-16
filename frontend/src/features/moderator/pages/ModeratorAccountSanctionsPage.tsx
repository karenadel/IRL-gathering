import { useState } from "react";

import AdminPageHeader from "../../admin/components/AdminPageHeader";
import DataTable, {
  type DataTableColumn,
} from "../../admin/components/DataTable";
import Notice from "../../admin/components/Notice";
import {
  AccountStateBadge,
  ApprovalBadge,
} from "../../admin/components/StatusBadge";
import { ROLE_LABELS } from "../../admin/config/adminPresentation";
import type {
  AccountDirectoryEntry,
  AccountStateFilter,
} from "../../admin/types/admin.types";
import useModeratorAccounts, {
  type ModeratorRoleFilter,
} from "../hooks/useModeratorAccounts";
import ModeratorAccountModal from "../components/ModeratorAccountModal";

import "../../admin/pages/admin-pages.css";

/**
 * Standalone sanctions directory. It intentionally lives outside the report
 * queue: `/moderation/users` is the full non-admin directory, not a report feed.
 */
function ModeratorAccountSanctionsPage() {
  const [search, setSearch] = useState(
    () => new URLSearchParams(window.location.search).get("search") ?? ""
  );
  const [role, setRole] = useState<ModeratorRoleFilter>("all");
  const [state, setState] = useState<AccountStateFilter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const {
    accounts,
    isLoading,
    isRefreshing,
    error,
    refetch,
    loadMore,
    hasMore,
    isLoadingMore,
    appliedSearch,
  } = useModeratorAccounts({ search, role, state });

  const selectedAccount =
    accounts.find((account) => account.id === selectedId) ?? null;

  const columns: DataTableColumn<AccountDirectoryEntry>[] = [
    {
      key: "name",
      header: "Name",
      width: "21%",
      minWidth: 160,
      render: (account) => (
        <span className="admin-table__primary" title={account.fullName}>
          {account.fullName}
        </span>
      ),
    },
    {
      key: "email",
      header: "Email",
      width: "24%",
      minWidth: 200,
      render: (account) => (
        <span className="admin-table__secondary" title={account.email}>
          {account.email}
        </span>
      ),
    },
    {
      key: "role",
      header: "Role",
      width: "12%",
      nowrap: true,
      render: (account) => (
        <span className="admin-table__role">{ROLE_LABELS[account.role]}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      width: "12%",
      nowrap: true,
      render: (account) => <AccountStateBadge state={account.accountState} />,
    },
    {
      key: "moderator",
      header: "Moderator approval",
      width: "14%",
      minWidth: 120,
      render: (account) =>
        account.moderatorApprovalStatus ? (
          <ApprovalBadge status={account.moderatorApprovalStatus} />
        ) : (
          <span className="admin-table__secondary">—</span>
        ),
    },
    {
      key: "actions",
      header: "Actions",
      nowrap: true,
      render: (account) => (
        <div className="admin-table__actions">
          <button
            type="button"
            className="admin-button admin-button--small"
            onClick={() => setSelectedId(account.id)}
          >
            View &amp; sanction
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
            Account <em>sanctions</em>
          </>
        }
        description={
          <p>
            Search the full account directory and issue a standalone sanction.
            Reports about accounts are reviewed in Reports &amp; moderation;
            revoking a sanction still requires an administrator.
          </p>
        }
      />

      {notice && (
        <Notice tone="success" title="Sanction recorded">
          {notice}
        </Notice>
      )}

      <div className="admin-toolbar">
        <label className="admin-field">
          <span>Search accounts</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name or email"
            maxLength={150}
            autoComplete="off"
          />
        </label>

        <label className="admin-field">
          <span>Account type</span>
          <select
            value={role}
            onChange={(event) =>
              setRole(event.target.value as ModeratorRoleFilter)
            }
          >
            <option value="all">All types</option>
            <option value="student">Student</option>
            <option value="organizer">Organizer</option>
            <option value="moderator">Moderator</option>
          </select>
        </label>

        <label className="admin-field">
          <span>Account state</span>
          <select
            value={state}
            onChange={(event) =>
              setState(event.target.value as AccountStateFilter)
            }
          >
            <option value="all">All states</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="banned">Banned</option>
            <option value="deactivated">Deactivated</option>
          </select>
        </label>
      </div>

      {error && (
        <Notice tone="error" title="Couldn't load accounts">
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
        rows={accounts}
        getRowKey={(account) => account.id}
        isLoading={isLoading}
        isRefreshing={isRefreshing}
        caption="Accounts available for sanctions"
        emptyTitle={error ? "Accounts are unavailable" : "No accounts found"}
        emptyMessage={
          error
            ? "Use the retry action above to try loading the directory again."
            : "Try a different name, email, account type or state."
        }
        minWidth={960}
      />

      {(hasMore || appliedSearch) && (
        <div className="admin-table-footer">
          {appliedSearch ? (
            <span className="admin-table-meta">
              Showing matches for “{appliedSearch}”
            </span>
          ) : (
            <span />
          )}

          {hasMore && (
            <button
              type="button"
              className="admin-button"
              disabled={isLoadingMore}
              onClick={() => void loadMore()}
            >
              {isLoadingMore ? "Loading…" : "Load more accounts"}
            </button>
          )}
        </div>
      )}

      {selectedAccount && (
        <ModeratorAccountModal
          account={selectedAccount}
          onClose={() => setSelectedId(null)}
          onAccountChanged={(message) => {
            setNotice(message);
            void refetch();
          }}
        />
      )}
    </section>
  );
}

export default ModeratorAccountSanctionsPage;
