import { useMemo, useState } from "react";

import Toast from "../../../shared/components/Toast";
import { useAuth } from "../../auth/hooks/useAuth";
import AdminPageHeader from "../components/AdminPageHeader";
import AdminTabs from "../components/AdminTabs";
import AdministratorAccountModal from "../components/AdministratorAccountModal";
import BackendSupportNotice from "../components/BackendSupportNotice";
import DataTable, { type DataTableColumn } from "../components/DataTable";
import ModeratorDecisionModal from "../components/ModeratorDecisionModal";
import ModeratorDetailsModal from "../components/ModeratorDetailsModal";
import Notice from "../components/Notice";
import StaffInviteModal from "../components/StaffInviteModal";
import {
  AccountStateBadge,
  ApprovalBadge,
  StatusBadge,
} from "../components/StatusBadge";
import useModeratorRequests from "../hooks/useModeratorRequests";
import useAdministrators from "../hooks/useAdministrators";
import type {
  AdministratorEntry,
  ModeratorDecision,
  ModeratorStaff,
  ModeratorStatusFilter,
} from "../types/admin.types";
import { formatAdminDate } from "../utils/formatAdminDate";

import "../components/admin-workflows.css";
import "./admin-pages.css";

type StaffTab = "moderators" | "administrators" | "invitations";

interface DecisionTarget {
  request: ModeratorStaff;
  decision: ModeratorDecision;
}

const STAFF_TABS = [
  { id: "moderators", label: "Moderators" },
  { id: "administrators", label: "Administrators" },
  { id: "invitations", label: "Invitations" },
];

interface StaffInvitationRow {
  id: string;
  email: string;
  proposedRole: string;
  invitedBy: string;
  invitedAt: string;
  status: string;
}

const INVITATION_COLUMNS: DataTableColumn<StaffInvitationRow>[] = [
  {
    key: "email",
    header: "Invitee",
    render: (invitation) => (
      <span className="admin-table__primary">{invitation.email}</span>
    ),
  },
  {
    key: "role",
    header: "Proposed role",
    render: (invitation) => (
      <span className="admin-table__secondary">
        {invitation.proposedRole}
      </span>
    ),
  },
  {
    key: "invitedBy",
    header: "Invited by",
    render: (invitation) => (
      <span className="admin-table__secondary">
        {invitation.invitedBy}
      </span>
    ),
  },
  {
    key: "invitedAt",
    header: "Invited",
    render: (invitation) => (
      <span className="admin-table__secondary">
        {invitation.invitedAt}
      </span>
    ),
  },
  {
    key: "status",
    header: "Status",
    render: (invitation) => (
      <span className="admin-table__secondary">{invitation.status}</span>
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
        title="Revoking an invitation requires a backend endpoint."
      >
        Revoke
      </button>
    ),
  },
];

function StaffManagementPage() {
  const { user } = useAuth();

  const [tab, setTab] = useState<StaffTab>("moderators");
  const [status, setStatus] = useState<ModeratorStatusFilter>("pending");
  const [search, setSearch] = useState("");
  const [adminSearch, setAdminSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedAdminId, setSelectedAdminId] = useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [decisionTarget, setDecisionTarget] =
    useState<DecisionTarget | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const {
    requests,
    isLoading,
    isRefreshing,
    error,
    actionError,
    pendingUserId,
    decide,
    refetch,
    clearActionError,
  } = useModeratorRequests(status, {
    enabled: tab === "moderators",
  });
  const adminDirectory = useAdministrators(adminSearch, tab === "administrators");

  const adminColumns: DataTableColumn<AdministratorEntry>[] = [
    {
      key: "name",
      header: "Name",
      render: (admin) => <span className="admin-table__primary">{admin.fullName}</span>,
    },
    {
      key: "email",
      header: "Email",
      render: (admin) => <span className="admin-table__secondary">{admin.email}</span>,
    },
    {
      key: "state",
      header: "State",
      render: (admin) => (
        <div className="admin-badge-row">
          <AccountStateBadge state={admin.accountState} />
          {admin.isAbsolute && <StatusBadge tone="info">Absolute</StatusBadge>}
          {admin.deletedAt && <StatusBadge tone="danger">Deleted</StatusBadge>}
        </div>
      ),
    },
    {
      key: "created",
      header: "Created",
      render: (admin) => <span className="admin-table__secondary">{formatAdminDate(admin.createdAt)}</span>,
    },
    {
      key: "actions",
      header: "Actions",
      render: (admin) => (
        <div className="admin-table__actions">
          <button
            type="button"
            className="admin-button admin-button--small"
            onClick={() => setSelectedAdminId(admin.id)}
          >
            Manage
          </button>
        </div>
      ),
    },
  ];

  const filteredRequests = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return requests;

    return requests.filter(
      (request) =>
        request.fullName.toLowerCase().includes(query) ||
        request.email.toLowerCase().includes(query)
    );
  }, [requests, search]);

  const selectedRequest =
    filteredRequests.find((request) => request.userId === selectedId) ?? null;
  const selectedAdministrator =
    adminDirectory.administrators.find((admin) => admin.id === selectedAdminId) ??
    null;

  const columns: DataTableColumn<ModeratorStaff>[] = [
    {
      key: "name",
      header: "Name",
      render: (request) => (
        <span className="admin-table__primary" title={request.fullName}>
          {request.fullName}
        </span>
      ),
    },
    {
      key: "email",
      header: "Email",
      render: (request) => (
        <span className="admin-table__secondary" title={request.email}>
          {request.email}
        </span>
      ),
    },
    {
      key: "role",
      header: "Role",
      render: () => <span className="admin-table__role">Moderator</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (request) => (
        <div className="admin-badge-row">
          <ApprovalBadge status={request.status} />
          <AccountStateBadge state={request.accountState} />
        </div>
      ),
    },
    {
      key: "requested",
      header: "Requested",
      render: (request) => (
        <span className="admin-table__secondary">
          {formatAdminDate(request.requestedAt)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (request) => (
        <div className="admin-table__actions">
          <button
            type="button"
            className="admin-button admin-button--small"
            onClick={() => setSelectedId(request.userId)}
          >
            Review
          </button>
        </div>
      ),
    },
  ];

  async function submitDecision(): Promise<boolean> {
    if (!decisionTarget) return false;

    const succeeded = await decide(
      decisionTarget.request.userId,
      decisionTarget.decision
    );

    if (succeeded) {
      setNotice(
        decisionTarget.decision === "approved"
          ? `${decisionTarget.request.fullName} was approved as a moderator.`
          : `${decisionTarget.request.fullName}'s application was rejected.`
      );
    }

    return succeeded;
  }

  function closeDecision() {
    setDecisionTarget(null);
    clearActionError();
  }

  return (
    <section className="admin-page">
      <AdminPageHeader
        title={
          <>
            Staff <em>management</em>
          </>
        }
        description={
          <p>
            Review moderator applications, inspect administrators and prepare
            staff invitations.
          </p>
        }
        actions={
          <button
            type="button"
            className="admin-button admin-button--primary"
            onClick={() => setInviteOpen(true)}
          >
            Invite staff
          </button>
        }
      />

      <AdminTabs
        tabs={STAFF_TABS}
        active={tab}
        onChange={(id) => setTab(id as StaffTab)}
      />

      {tab === "moderators" ? (
        <>
          <div className="admin-toolbar admin-toolbar--staff">
            <label className="admin-field">
              <span>Search moderators</span>
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by name or email"
                autoComplete="off"
              />
            </label>

            <label className="admin-field">
              <span>Application status</span>
              <select
                value={status}
                onChange={(event) =>
                  setStatus(event.target.value as ModeratorStatusFilter)
                }
              >
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
                <option value="all">All applications</option>
              </select>
            </label>
          </div>

          {error && (
            <Notice tone="error" title="Couldn't load moderator applications">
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
            rows={filteredRequests}
            getRowKey={(request) => request.userId}
            isLoading={isLoading}
            isRefreshing={isRefreshing}
            caption="Moderator applications"
            emptyTitle={
              error ? "Applications are unavailable" : "No moderators found"
            }
            emptyMessage={
              error
                ? "Use the retry action above to load the application queue again."
                : search.trim()
                  ? "Try a different name or email."
                  : "There are no applications with this status."
            }
          />

          <div className="admin-table-footer" />

          <BackendSupportNotice
            title="Staff creation and editing require backend support"
            items={[
              "Create a new moderator or administrator account.",
              "Edit a staff member's name or email.",
              "Directly activate or deactivate a staff account.",
            ]}
          >
            <p>
              The table above uses the real moderator application workflow.
              Creating and editing staff records require dedicated backend endpoints.
            </p>
          </BackendSupportNotice>
        </>
      ) : tab === "administrators" ? (
        <div className="admin-staff-admin">
          <div className="admin-staff-admin__current">
            <span className="admin-staff-admin__avatar" aria-hidden="true">
              {user?.fullName?.charAt(0).toUpperCase() ?? "A"}
            </span>
            <div>
              <span className="admin-staff-admin__eyebrow">
                Signed in as
              </span>
              <strong>
                {user?.fullName ?? "Administrator preview"}
              </strong>
              <span>{user?.email ?? "Preview session"}</span>
            </div>
            {user && (
              <AccountStateBadge state={user.accountState} />
            )}
          </div>

          <div className="admin-toolbar admin-toolbar--single">
            <label className="admin-field">
              <span>Search administrators</span>
              <input
                type="search"
                value={adminSearch}
                maxLength={150}
                onChange={(event) => setAdminSearch(event.target.value)}
                placeholder="Search by name or email"
              />
            </label>
          </div>

          {adminDirectory.error && (
            <Notice tone="error" title="Couldn't load administrators">
              {adminDirectory.error}{" "}
              <button type="button" className="admin-link-button" onClick={adminDirectory.refetch}>Try again</button>
            </Notice>
          )}
          <DataTable columns={adminColumns} rows={adminDirectory.administrators}
            getRowKey={(admin) => admin.id} caption="Administrators"
            isLoading={adminDirectory.loading && adminDirectory.administrators.length === 0}
            emptyTitle={adminDirectory.error ? "Administrators unavailable" : "No administrators found"}
            emptyMessage="Try another search or retry the request." />
          {adminDirectory.hasMore && (
            <div className="admin-table-footer">
              <span />
              <button type="button" className="admin-button" disabled={adminDirectory.loading}
                onClick={() => void adminDirectory.loadMore()}>
                {adminDirectory.loading ? "Loading…" : "Load more administrators"}
              </button>
            </div>
          )}
          <BackendSupportNotice title="Staff creation and editing require backend support"
            items={["Create a moderator or administrator account.", "Edit another staff member.", "Deactivate or reactivate staff accounts."]}>
            <p>The directory above is live. Only the absolute administrator can soft-delete a regular administrator, using the separate owner deletion password; creation, editing and other state changes remain unavailable until their guarded backend routes exist.</p>
          </BackendSupportNotice>
        </div>
      ) : (
        <div className="admin-staff-admin">
          <div className="admin-invite-card">
            <span className="admin-invite-card__eyebrow">
              Invitation workflow
            </span>
            <h2>Move an existing account into a staff role</h2>
            <p>
              Invitations keep the person&apos;s current role until they accept.
              Acceptance switches their active role and requires a fresh login.
              Pending invitations stay visible here for administrators.
            </p>
            <ul className="admin-invite-card__steps">
              <li>
                <span>1</span>
                Invite by email
              </li>
              <li>
                <span>2</span>
                They accept or decline
              </li>
              <li>
                <span>3</span>
                Role switches on next login
              </li>
            </ul>
            <div className="admin-preview-actions">
              <button
                type="button"
                className="admin-button admin-button--primary"
                onClick={() => setInviteOpen(true)}
              >
                Invite staff member
              </button>
            </div>
          </div>

          <BackendSupportNotice
            title="Invitations are not connected yet"
            items={[
              "Send an invitation to an existing account.",
              "List pending and historical invitations.",
              "Revoke a pending invitation.",
              "Accept or decline an invitation from the recipient account.",
              "Block duplicate invitations and protect the last active administrator.",
            ]}
          >
            <p>
              The invitation contract is agreed but not implemented. The list
              below intentionally stays empty until the backend exposes it.
            </p>
          </BackendSupportNotice>

          <DataTable
            columns={INVITATION_COLUMNS}
            rows={[]}
            getRowKey={(invitation) => invitation.id}
            caption="Staff invitations"
            emptyTitle="No pending invitations"
            emptyMessage="Invitations will appear here once the backend exposes the invitation API."
            minWidth={940}
          />
        </div>
      )}

      {notice && (
        <Toast message={notice} onDismiss={() => setNotice(null)} />
      )}

      {selectedRequest && (
        <ModeratorDetailsModal
          request={selectedRequest}
          onClose={() => setSelectedId(null)}
          onOpenDecision={(decision) => {
            clearActionError();
            setDecisionTarget({ request: selectedRequest, decision });
            setSelectedId(null);
          }}
          onChanged={() => void refetch()}
        />
      )}

      {selectedAdministrator && (
        <AdministratorAccountModal
          administrator={selectedAdministrator}
          onClose={() => setSelectedAdminId(null)}
          onDeleted={() => {
            setSelectedAdminId(null);
            setNotice(
              `${selectedAdministrator.fullName} was deleted. Public posts are now hidden.`
            );
            adminDirectory.refetch();
          }}
        />
      )}

      {decisionTarget && (
        <ModeratorDecisionModal
          request={decisionTarget.request}
          decision={decisionTarget.decision}
          onClose={closeDecision}
          onSubmit={submitDecision}
          isBusy={pendingUserId === decisionTarget.request.userId}
          error={actionError}
        />
      )}

      {inviteOpen && (
        <StaffInviteModal onClose={() => setInviteOpen(false)} />
      )}

    </section>
  );
}

export default StaffManagementPage;
