
import { useState } from "react";
import Toast from "../../../shared/components/Toast";
import AdminPageHeader from "../components/AdminPageHeader";
import AccountDetailsModal from "../components/AccountDetailsModal";
import DataTable, { type DataTableColumn } from "../components/DataTable";
import Notice from "../components/Notice";
import TableToolbar from "../components/TableToolbar";
import { AccountStateBadge, StatusBadge } from "../components/StatusBadge";
import {
  EmailCell,
  IdentityCell,
  RoleBadge,
} from "../components/WorkspaceUI";
import useAccounts from "../hooks/useAccounts";
import type {
  AccountDirectoryEntry,
  AccountRoleFilter,
  AccountStateFilter,
} from "../types/admin.types";
import "./admin-pages.css";
function AccountManagementPage() {
  const [search, setSearch] = useState(
    () => new URLSearchParams(window.location.search).get("search") ?? ""
  );
  const [role, setRole] = useState<AccountRoleFilter>("all");
  const [state, setState] = useState<AccountStateFilter>("all");
  const [selected, setSelected] = useState<AccountDirectoryEntry | null>(null);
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

  // A background refresh/filter must not unmount an open confirmation dialog.
  const selectedAccount = selected
    ? accounts.find((account) => account.id === selected.id) ?? selected
    : null;

  const columns: DataTableColumn<AccountDirectoryEntry>[] = [
    {
      key: "name",
      header: "Name",
      width: "22%",
      minWidth: 170,
      render: (account) => (
        <IdentityCell
          name={account.fullName}
          onNameClick={() => setSelected(account)}
          src={account.profilePhotoUrl}
          secondary={account.deletedAt ? "Deleted account" : undefined}
        />
      ),
    },
    {
      key: "email",
      header: "Email",
      detailOnly: true,
      render: (account) => <EmailCell email={account.email} />,
    },
    {
      key: "role",
      header: "Role",
      width: "13%",
      nowrap: true,
      render: (account) => <RoleBadge role={account.role} />,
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
            onClick={() => setSelected(account)}
          >
            Manage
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
            Account <em>management</em>
          </>
        }
      />

      <TableToolbar caption="Account directory filters">
        <label className="admin-field">
          <span>Search accounts</span>
          <input
            type="search"
            name="account-directory-search"
            value={search}
            onChange={(event) => {
              if (!selected) setSearch(event.target.value);
            }}
            disabled={selected !== null}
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
      </TableToolbar>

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
          key={selectedAccount.id}
          account={selectedAccount}
          onClose={() => setSelected(null)}
          onAccountChanged={(message) => {
            if (message) setNotice(message);
            void refetch();
          }}
          onDeleted={() => {
            setSelected(null);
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
