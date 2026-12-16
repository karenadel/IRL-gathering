
import { useState } from "react";

import Toast from "../../../shared/components/Toast";
import AdminPageHeader from "../components/AdminPageHeader";
import AccountDetailsModal from "../components/AccountDetailsModal";
import DataTable, { type DataTableColumn } from "../components/DataTable";
import Notice from "../components/Notice";
import { AccountStateBadge, StatusBadge } from "../components/StatusBadge";
import { ROLE_LABELS } from "../config/adminPresentation";
import useAccounts from "../hooks/useAccounts";
import type {
  AccountDirectoryEntry,
  AccountRoleFilter,
  AccountStateFilter,
} from "../types/admin.types";

import "./admin-pages.css";

function AccountManagementPage() {
  const [search, setSearch] = useState("");
  const [role, setRole] = useState<AccountRoleFilter>("all");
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
  } = useAccounts({ search, role, state });

  const selectedAccount =
    accounts.find((account) => account.id === selectedId) ?? null;

  const columns: DataTableColumn<AccountDirectoryEntry>[] = [
    {
      key: "name",
      header: "Name",
      width: "22%",
      minWidth: 170,
      render: (account) => (
        <span className="admin-table__primary" title={account.fullName}>
          {account.fullName}
        </span>
      ),
    },
    {
      key: "email",
      header: "Email",
      width: "28%",
      minWidth: 220,
      render: (account) => (
        <span className="admin-table__secondary" title={account.email}>
          {account.email}
        </span>
      ),
    },
    {
      key: "role",
      header: "Role",
      width: "13%",
      nowrap: true,
      render: (account) => (
        <span className="admin-table__role">
          {ROLE_LABELS[account.role]}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      width: "19%",
      minWidth: 150,
      render: (account) => (
        <div className="admin-badge-row">
          <AccountStateBadge state={account.accountState} />
          {account.deletedAt && (
            <StatusBadge tone="danger">Deleted</StatusBadge>
          )}
        </div>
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
            Manage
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
            Account <em>management</em>
          </>
        }
        description="Find student, organizer and moderator accounts, review their sanction history and manage restrictions. Deleted accounts are read-only audit records."
      />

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
              setRole(event.target.value as AccountRoleFilter)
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
            <option value="deleted">Deleted (archive)</option>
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
        caption="Student, organizer, and moderator accounts"
        emptyTitle={
          error ? "Accounts are unavailable" : "No accounts found"
        }
        emptyMessage={
          error
            ? "Use the retry action above to try loading the directory again."
            : "Try a different name, email, account type or state."
        }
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
        <AccountDetailsModal
          account={selectedAccount}
          onClose={() => setSelectedId(null)}
          onAccountChanged={(message) => {
            if (message) setNotice(message);
            void refetch();
          }}
          onDeleted={() => {
            setSelectedId(null);
            setNotice(
              `${selectedAccount.fullName} was deleted. Public posts are now hidden.`
            );
          }}
        />
      )}

      {notice && (
        <Toast message={notice} onDismiss={() => setNotice(null)} />
      )}
    </section>
  );
}

export default AccountManagementPage;
