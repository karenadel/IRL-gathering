import { useState } from "react";

import AdminPageHeader from "../../admin/components/AdminPageHeader";
import AdminTabs from "../../admin/components/AdminTabs";
import BackendSupportNotice from "../../admin/components/BackendSupportNotice";
import DataTable, {
  type DataTableColumn,
} from "../../admin/components/DataTable";
import Notice from "../../admin/components/Notice";
import {
  AccountStateBadge,
  ApprovalBadge,
  StatusBadge,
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

interface ReportRow {
  id: string;
  targetType: "account" | "outing" | "announcement";
  target: string;
  reporter: string;
  severity: string;
  submittedAt: string;
  status: string;
  reason: string;
}

const REPORT_TARGET_LABELS: Record<ReportRow["targetType"], string> = {
  account: "Account",
  outing: "Outing",
  announcement: "Announcement",
};

const reportColumns: DataTableColumn<ReportRow>[] = [
  {
    key: "id",
    header: "Report ID",
    render: (report) => (
      <span className="admin-table__primary">#{report.id}</span>
    ),
  },
  {
    key: "targetType",
    header: "Target type",
    render: (report) => (
      <span className="admin-table__secondary">
        {REPORT_TARGET_LABELS[report.targetType]}
      </span>
    ),
  },
  {
    key: "target",
    header: "Target",
    render: (report) => report.target,
  },
  {
    key: "reporter",
    header: "Reporter",
    render: (report) => report.reporter,
  },
  {
    key: "severity",
    header: "Severity",
    render: (report) => (
      <StatusBadge tone="neutral">{report.severity}</StatusBadge>
    ),
  },
  {
    key: "submittedAt",
    header: "Submitted",
    render: (report) => report.submittedAt,
  },
  {
    key: "status",
    header: "Status",
    render: (report) => (
      <StatusBadge tone="neutral">{report.status}</StatusBadge>
    ),
  },
  {
    key: "reason",
    header: "Report reason",
    render: (report) => (
      <span className="admin-table__secondary" title={report.reason}>
        {report.reason}
      </span>
    ),
  },
  {
    key: "actions",
    header: "Actions",
    render: () => (
      <button
        type="button"
        className="admin-button admin-button--small"
        disabled
        title="Report details require a backend endpoint."
      >
        View details
      </button>
    ),
  },
];

function ReportsTab() {
  return (
    <>
      <BackendSupportNotice
        title="Report review is not available yet"
        items={[
          "List and filter submitted reports.",
          "Open a report and inspect the reported account, outing or announcement.",
          "Record a decision, decision reason and the reviewing moderator.",
          "Resolve the report after a decision.",
          "Remove reported content independently of any sanction.",
          "View or issue sanctions linked to the report.",
        ]}
      >
        <p>
          The database has a <code>Report</code> model with{" "}
          <code>decidedByModeratorId</code>, <code>decisionType</code>,{" "}
          <code>decisionReason</code> and <code>decidedAt</code>, but the
          backend exposes no report routes. The frontend cannot retrieve or
          decide any report, so no report rows are shown.
        </p>
      </BackendSupportNotice>

      <div className="admin-toolbar">
        <label className="admin-field">
          <span>Target type</span>
          <select disabled defaultValue="all">
            <option value="all">Account, outing and announcement reports</option>
          </select>
        </label>

        <label className="admin-field">
          <span>Report status</span>
          <select disabled defaultValue="all">
            <option value="all">All statuses</option>
          </select>
        </label>

        <label className="admin-field">
          <span>Severity</span>
          <select disabled defaultValue="all">
            <option value="all">All severities</option>
          </select>
        </label>
      </div>

      <p className="admin-table-hint">
        These controls are disabled because the backend does not expose report
        filtering or report details.
      </p>

      <DataTable
        columns={reportColumns}
        rows={[]}
        getRowKey={(report) => report.id}
        caption="Submitted reports"
        emptyTitle="Report data is unavailable"
        emptyMessage="The backend does not expose a reports endpoint, so no reports can be displayed."
        minWidth={1180}
      />
    </>
  );
}

function AccountSanctionsTab() {
  const [search, setSearch] = useState("");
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
      render: (account) => (
        <span className="admin-table__primary" title={account.fullName}>
          {account.fullName}
        </span>
      ),
    },
    {
      key: "email",
      header: "Email",
      render: (account) => (
        <span className="admin-table__secondary" title={account.email}>
          {account.email}
        </span>
      ),
    },
    {
      key: "role",
      header: "Role",
      render: (account) => (
        <span className="admin-table__role">
          {ROLE_LABELS[account.role]}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (account) => (
        <AccountStateBadge state={account.accountState} />
      ),
    },
    {
      key: "moderator",
      header: "Moderator approval",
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
    <>
      <Notice tone="info" title="Standalone account sanctions">
        <p>
          This workspace issues standalone warnings, suspensions and bans. The
          current moderator API does not accept a report id, so sanctions issued
          here are not linked to a report. Revoking a sanction remains
          administrator-only.
        </p>
      </Notice>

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
        emptyTitle={
          error ? "Accounts are unavailable" : "No accounts found"
        }
        emptyMessage={
          error
            ? "Use the retry action above to try loading the directory again."
            : "Try a different name, email, account type or state."
        }
        minWidth={960}
      />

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

      <p className="admin-table-hint">
        The moderation directory is paginated at 50 accounts per page and
        excludes administrators. Refine your search to narrow the results.
        {appliedSearch
          ? ` Showing matches for “${appliedSearch}”.`
          : ""}
      </p>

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
    </>
  );
}

function ModeratorReportsModerationPage() {
  const [activeTab, setActiveTab] = useState<"reports" | "sanctions">(
    "reports"
  );

  return (
    <section className="admin-page">
      <AdminPageHeader
        eyebrow="Moderator workspace"
        title={
          <>
            Reports &amp; <em>moderation</em>
          </>
        }
        description="Review reports against accounts, outings and announcements, record decisions and manage account sanctions."
      />

      <AdminTabs
        tabs={[
          { id: "reports", label: "Reports" },
          { id: "sanctions", label: "Account sanctions" },
        ]}
        active={activeTab}
        onChange={(id) => setActiveTab(id as "reports" | "sanctions")}
        label="Moderation sections"
      />

      {activeTab === "reports" ? <ReportsTab /> : <AccountSanctionsTab />}
    </section>
  );
}

export default ModeratorReportsModerationPage;
