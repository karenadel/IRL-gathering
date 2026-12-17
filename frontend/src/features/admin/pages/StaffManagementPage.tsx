import { useCallback, useEffect, useMemo, useState } from "react";

import { getApiError } from "../../../shared/utils/getErrorMessage";

import Toast from "../../../shared/components/Toast";
import { useAuth } from "../../auth/hooks/useAuth";
import AdminPageHeader from "../components/AdminPageHeader";
import AdminTabs from "../components/AdminTabs";
import AdministratorAccountModal from "../components/AdministratorAccountModal";
import ConfirmDialog from "../components/ConfirmDialog";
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
import {
  activateAdminAccount,
  deactivateAdminAccount,
} from "../api/admin.api";
import {
  listStaffInvitations,
  listStaffSignupInvitations,
  resendStaffSignupInvitation,
  revokeStaffInvitation,
  revokeStaffSignupInvitation,
  type StaffInvitation,
  type StaffSignupInvitation,
} from "../api/staff-invitations.api";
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
  const [invitations, setInvitations] = useState<StaffInvitation[]>([]);
  const [invitationsLoading, setInvitationsLoading] = useState(false);
  const [invitationsError, setInvitationsError] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [newStaffInvitations, setNewStaffInvitations] = useState<StaffSignupInvitation[]>([]);
  const [deactivateTarget, setDeactivateTarget] =
    useState<{ id: string; fullName: string } | null>(null);
  const [deactivateReason, setDeactivateReason] = useState("");
  const [stateBusy, setStateBusy] = useState(false);
  const [stateError, setStateError] = useState<string | null>(null);

  const loadInvitations = useCallback(async () => {
    setInvitationsLoading(true);
    setInvitationsError(null);
    try {
      const [existingRows, signupRows] = await Promise.all([
        listStaffInvitations("all"),
        listStaffSignupInvitations(),
      ]);
      setInvitations(existingRows);
      setNewStaffInvitations(signupRows);
    } catch (caught) {
      setInvitationsError(getApiError(caught).message);
    } finally {
      setInvitationsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tab === "invitations") queueMicrotask(() => void loadInvitations());
  }, [tab, loadInvitations]);

  async function revokeInvitation(invitation: StaffInvitation) {
    setRevokingId(invitation.id);
    setInvitationsError(null);
    try {
      await revokeStaffInvitation(invitation.id);
      setNotice(`Invitation for ${invitation.invitedUser.email} was revoked.`);
      await loadInvitations();
    } catch (caught) {
      setInvitationsError(getApiError(caught).message);
    } finally {
      setRevokingId(null);
    }
  }

  async function revokeNewInvitation(id: string) {
    setRevokingId(id);
    setInvitationsError(null);
    try {
      await revokeStaffSignupInvitation(id);
      setNotice("Signup invitation revoked.");
      await loadInvitations();
    } catch (caught) {
      setInvitationsError(getApiError(caught).message);
    } finally {
      setRevokingId(null);
    }
  }

  async function resendNewInvitation(id: string) {
    setRevokingId(id);
    setInvitationsError(null);
    try {
      await resendStaffSignupInvitation(id);
      setNotice("A fresh signup link was emailed; the previous link is invalid.");
      await loadInvitations();
    } catch (caught) {
      setInvitationsError(getApiError(caught).message);
      await loadInvitations();
    } finally {
      setRevokingId(null);
    }
  }

  async function confirmDeactivate() {
    if (!deactivateTarget || stateBusy) return;
    if (!deactivateReason.trim()) {
      setStateError("A reason is required to deactivate an account.");
      return;
    }
    setStateBusy(true);
    setStateError(null);
    try {
      await deactivateAdminAccount(deactivateTarget.id, deactivateReason.trim());
      setNotice(`${deactivateTarget.fullName}'s account was deactivated.`);
      setDeactivateTarget(null);
      setDeactivateReason("");
      adminDirectory.refetch();
      refetch();
    } catch (caught) {
      setStateError(getApiError(caught).message);
    } finally {
      setStateBusy(false);
    }
  }

  async function activate(target: { id: string; fullName: string }) {
    if (stateBusy) return;
    setStateBusy(true);
    setStateError(null);
    try {
      await activateAdminAccount(target.id);
      setNotice(`${target.fullName}'s account was reactivated.`);
      adminDirectory.refetch();
      refetch();
    } catch (caught) {
      setNotice(`Couldn't reactivate account: ${getApiError(caught).message}`);
    } finally {
      setStateBusy(false);
    }
  }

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

  const adminDirectory = useAdministrators(
    adminSearch,
    tab === "administrators"
  );

  const adminColumns: DataTableColumn<AdministratorEntry>[] = [
    {
      key: "name",
      header: "Name",
      width: "20%",
      minWidth: 160,
      render: (admin) => (
        <span className="admin-table__primary">{admin.fullName}</span>
      ),
    },
    {
      key: "email",
      header: "Email",
      width: "24%",
      minWidth: 200,
      render: (admin) => (
        <span className="admin-table__secondary">{admin.email}</span>
      ),
    },
    {
      key: "state",
      header: "State",
      width: "18%",
      minWidth: 140,
      render: (admin) => (
        <div className="admin-badge-row">
          <AccountStateBadge state={admin.accountState} />
          {admin.isAbsolute && (
            <StatusBadge tone="info">Absolute</StatusBadge>
          )}
          {admin.deletedAt && (
            <StatusBadge tone="danger">Deleted</StatusBadge>
          )}
        </div>
      ),
    },
    {
      key: "created",
      header: "Created",
      width: "14%",
      nowrap: true,
      render: (admin) => (
        <span className="admin-table__secondary">
          {formatAdminDate(admin.createdAt)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      nowrap: true,
      render: (admin) => {
        const isSelf = admin.id === user?.id;
        const isDeactivated = admin.accountState === "deactivated";
        const isActive = admin.accountState === "active";
        const canChangeState =
          Boolean(user?.isAbsolute) &&
          !isSelf &&
          !admin.isAbsolute &&
          !admin.deletedAt &&
          (isActive || isDeactivated);
        const stateTitle = isSelf
          ? "You cannot deactivate your own account."
          : admin.isAbsolute
            ? "The absolute administrator cannot be deactivated."
            : !user?.isAbsolute
              ? "Only the absolute administrator can change another administrator's state."
              : admin.deletedAt
                ? "Deleted accounts cannot be changed."
                : undefined;

        return (
          <div className="admin-table__actions">
            <button
              type="button"
              className="admin-button admin-button--small"
              onClick={() => setSelectedAdminId(admin.id)}
            >
              Manage
            </button>
            {isDeactivated ? (
              <button
                type="button"
                className="admin-button admin-button--small"
                disabled={stateBusy || !canChangeState}
                title={stateTitle}
                onClick={() =>
                  void activate({ id: admin.id, fullName: admin.fullName })
                }
              >
                Activate
              </button>
            ) : (
              <button
                type="button"
                className="admin-button admin-button--small admin-button--danger"
                disabled={stateBusy || !canChangeState}
                title={stateTitle}
                onClick={() => {
                  setStateError(null);
                  setDeactivateReason("");
                  setDeactivateTarget(admin);
                }}
              >
                Deactivate
              </button>
            )}
          </div>
        );
      },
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

  const invitationColumns: DataTableColumn<StaffInvitation>[] = [
    {
      key: "email",
      header: "Invitee",
      width: "25%",
      minWidth: 190,
      render: (invitation) => (
        <div>
          <span className="admin-table__primary">{invitation.invitedUser.fullName}</span>
          <span className="admin-table__secondary">{invitation.invitedUser.email}</span>
        </div>
      ),
    },
    {
      key: "role",
      header: "Proposed role",
      width: "18%",
      minWidth: 140,
      render: (invitation) => (
        <span className="admin-table__secondary">
          {invitation.proposedRole === "administrator" ? "Administrator" : "Moderator"}
          {` (from ${invitation.previousRole})`}
        </span>
      ),
    },
    {
      key: "invitedBy",
      header: "Invited by",
      width: "15%",
      minWidth: 130,
      render: (invitation) => (
        <span className="admin-table__secondary">{invitation.invitedBy.fullName}</span>
      ),
    },
    {
      key: "invitedAt",
      header: "Invited",
      width: "14%",
      nowrap: true,
      render: (invitation) => (
        <span className="admin-table__secondary">
          {formatAdminDate(invitation.createdAt)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      width: "10%",
      nowrap: true,
      render: (invitation) => (
        <StatusBadge
          tone={
            invitation.status === "accepted"
              ? "success"
              : invitation.status === "pending"
                ? "info"
                : "neutral"
          }
        >
          {invitation.status}
        </StatusBadge>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      nowrap: true,
      render: (invitation) => (
        <button
          type="button"
          className="admin-button admin-button--small"
          disabled={invitation.status !== "pending" || revokingId === invitation.id}
          onClick={() => void revokeInvitation(invitation)}
        >
          {revokingId === invitation.id ? "Revoking…" : "Revoke"}
        </button>
      ),
    },
  ];

  const signupInvitationColumns: DataTableColumn<StaffSignupInvitation>[] = [
    {
      key: "email",
      header: "Recipient email",
      width: "28%",
      minWidth: 200,
      render: (invitation) => (
        <span className="admin-table__primary">{invitation.email}</span>
      ),
    },
    {
      key: "role",
      header: "Proposed role",
      width: "16%",
      nowrap: true,
      render: (invitation) => (
        <span className="admin-table__secondary">
          {invitation.proposedRole === "administrator"
            ? "Administrator"
            : "Moderator"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      width: "12%",
      nowrap: true,
      render: (invitation) => (
        <StatusBadge
          tone={
            invitation.status === "claimed"
              ? "success"
              : invitation.status === "pending"
                ? "info"
                : "neutral"
          }
        >
          {invitation.status}
        </StatusBadge>
      ),
    },
    {
      key: "sent",
      header: "Sent",
      width: "15%",
      nowrap: true,
      render: (invitation) => (
        <span className="admin-table__secondary">
          {formatAdminDate(invitation.createdAt)}
        </span>
      ),
    },
    {
      key: "claimed",
      header: "Claimed",
      width: "15%",
      nowrap: true,
      render: (invitation) => (
        <span className="admin-table__secondary">
          {invitation.claimedAt ? formatAdminDate(invitation.claimedAt) : "—"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      nowrap: true,
      render: (invitation) => (
        <div className="admin-table__actions">
          <button
            type="button"
            className="admin-button admin-button--small"
            disabled={
              invitation.status !== "pending" || revokingId === invitation.id
            }
            onClick={() => void resendNewInvitation(invitation.id)}
          >
            Resend
          </button>
          <button
            type="button"
            className="admin-button admin-button--small admin-button--danger"
            disabled={
              invitation.status !== "pending" || revokingId === invitation.id
            }
            onClick={() => void revokeNewInvitation(invitation.id)}
          >
            Revoke
          </button>
        </div>
      ),
    },
  ];

  const selectedRequest =
    filteredRequests.find((request) => request.userId === selectedId) ?? null;

  const selectedAdministrator =
    adminDirectory.administrators.find(
      (admin) => admin.id === selectedAdminId
    ) ?? null;

  const columns: DataTableColumn<ModeratorStaff>[] = [
    {
      key: "name",
      header: "Name",
      width: "19%",
      minWidth: 160,
      render: (request) => (
        <span className="admin-table__primary" title={request.fullName}>
          {request.fullName}
        </span>
      ),
    },
    {
      key: "email",
      header: "Email",
      width: "22%",
      minWidth: 200,
      render: (request) => (
        <span className="admin-table__secondary" title={request.email}>
          {request.email}
        </span>
      ),
    },
    {
      key: "role",
      header: "Role",
      width: "10%",
      nowrap: true,
      render: () => <span className="admin-table__role">Moderator</span>,
    },
    {
      key: "status",
      header: "Status",
      width: "15%",
      minWidth: 130,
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
      width: "13%",
      nowrap: true,
      render: (request) => (
        <span className="admin-table__secondary">
          {formatAdminDate(request.requestedAt)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      nowrap: true,
      render: (request) => {
        const isApproved = request.status === "approved";
        const isDeactivated = request.accountState === "deactivated";
        return (
          <div className="admin-table__actions">
            <button
              type="button"
              className="admin-button admin-button--small"
              onClick={() => setSelectedId(request.userId)}
            >
              Review
            </button>
            {isApproved &&
              (request.accountState === "active" ||
                request.accountState === "deactivated") && (
              <>
                {isDeactivated ? (
                  <button
                    type="button"
                    className="admin-button admin-button--small"
                    disabled={stateBusy}
                    onClick={() =>
                      void activate({
                        id: request.userId,
                        fullName: request.fullName,
                      })
                    }
                  >
                    Activate
                  </button>
                ) : (
                  <button
                    type="button"
                    className="admin-button admin-button--small admin-button--danger"
                    disabled={stateBusy}
                    onClick={() => {
                      setStateError(null);
                      setDeactivateReason("");
                      setDeactivateTarget({
                        id: request.userId,
                        fullName: request.fullName,
                      });
                    }}
                  >
                    Deactivate
                  </button>
                )}
              </>
            )}
          </div>
        );
      },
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
          : `${decisionTarget.request.fullName} 's application was rejected.`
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
            Review moderator applications, manage moderators and administrators,
            and invite existing users or new people by email.
          </p>
        }
        actions={
          <>
            <button
              type="button"
              className="admin-button admin-button--primary"
              onClick={() => setInviteOpen(true)}
            >
              Invite staff
            </button>
          </>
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
        </>
      ) : tab === "administrators" ? (
        <div className="admin-staff-admin">
          <div className="admin-staff-admin__current">
            <span className="admin-staff-admin__avatar" aria-hidden="true">
              {user?.profilePhotoUrl ? (
                <img src={user.profilePhotoUrl} alt="" />
              ) : (
                (user?.fullName?.charAt(0).toUpperCase() ?? "A")
              )}
            </span>

            <div>
              <span className="admin-staff-admin__eyebrow">
                Signed in as
              </span>
              <strong>{user?.fullName ?? "Administrator preview"}</strong>
              <span>{user?.email ?? "Preview session"}</span>
            </div>

            {user && <AccountStateBadge state={user.accountState} />}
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
              <button
                type="button"
                className="admin-link-button"
                onClick={adminDirectory.refetch}
              >
                Try again
              </button>
            </Notice>
          )}

          <DataTable
            columns={adminColumns}
            rows={adminDirectory.administrators}
            getRowKey={(admin) => admin.id}
            caption="Administrators"
            isLoading={
              adminDirectory.loading &&
              adminDirectory.administrators.length === 0
            }
            emptyTitle={
              adminDirectory.error
                ? "Administrators unavailable"
                : "No administrators found"
            }
            emptyMessage="Try another search or retry the request."
          />

          {adminDirectory.hasMore && (
            <div className="admin-table-footer">
              <span />
              <button
                type="button"
                className="admin-button"
                disabled={adminDirectory.loading}
                onClick={() => void adminDirectory.loadMore()}
              >
                {adminDirectory.loading
                  ? "Loading…"
                  : "Load more administrators"}
              </button>
            </div>
          )}
          <p className="admin-muted">Manage account state or delete a regular administrator if authorized. Personal details belong to the account owner; account email cannot be changed.</p>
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

          <Notice tone="info" title="Old activity stays intact">
            Invitations never change a role by themselves. After acceptance,
            earlier outings and organizations stay recorded, but only the new
            role has access. The recipient must sign in again.
          </Notice>

          {invitationsError && (
            <Notice tone="error" title="Couldn't load invitations">
              {invitationsError}{" "}
              <button type="button" className="admin-link-button" onClick={() => void loadInvitations()}>
                Try again
              </button>
            </Notice>
          )}

          <DataTable
            columns={invitationColumns}
            rows={invitations}
            getRowKey={(invitation) => invitation.id}
            isLoading={invitationsLoading}
            caption="Staff invitations"
            emptyTitle="No invitations yet"
            emptyMessage="Use “Invite staff” to invite an existing account."
            minWidth={940}
          />

          <h2 className="admin-section-title">New-account signup invitations</h2>
          <p className="admin-muted">
            New people receive an email signup link, verify their address, then
            accept the staff role at <code>/invitations</code>.
          </p>
          <DataTable
            columns={signupInvitationColumns}
            rows={newStaffInvitations}
            getRowKey={(invitation) => invitation.id}
            isLoading={invitationsLoading}
            caption="New-account signup invitations"
            emptyTitle="No signup invitations yet"
            emptyMessage="Choose “New person — email signup link” when inviting staff."
            minWidth={860}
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
          onChanged={() => adminDirectory.refetch()}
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
        <StaffInviteModal
          onClose={() => setInviteOpen(false)}
          onInvited={(mode) => {
            setInviteOpen(false);
            setNotice(
              mode === "new"
                ? "Signup link emailed. It appears under New-account signup invitations."
                : "Invitation created in-app. It appears in the Invitations tab."
            );
            setTab("invitations");
            void loadInvitations();
          }}
        />
      )}

      {deactivateTarget && (
        <ConfirmDialog
          title={`Deactivate ${deactivateTarget.fullName}?`}
          confirmLabel="Deactivate account"
          tone="danger"
          isBusy={stateBusy}
          error={stateError}
          onClose={() => {
            if (!stateBusy) {
              setDeactivateTarget(null);
              setStateError(null);
            }
          }}
          onConfirm={() => void confirmDeactivate()}
        >
          <p>
            Deactivation signs the account out everywhere and blocks sign-in
            until an administrator reactivates it. History is kept.
          </p>
          <label className="admin-field" htmlFor="staff-deactivate-reason">
            <span>Reason (required)</span>
            <textarea
              id="staff-deactivate-reason"
              value={deactivateReason}
              rows={3}
              maxLength={1000}
              disabled={stateBusy}
              onChange={(event) => setDeactivateReason(event.target.value)}
            />
          </label>
        </ConfirmDialog>
      )}

    </section>
  );
}

export default StaffManagementPage;
