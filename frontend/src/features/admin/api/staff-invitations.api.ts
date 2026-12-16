import api from "../../../api/client";

export type ProposedStaffRole = "moderator" | "administrator";
export type InvitationStatus = "pending" | "accepted" | "declined" | "revoked";

export interface StaffInvitation {
  id: string;
  proposedRole: ProposedStaffRole;
  previousRole: string;
  status: InvitationStatus;
  createdAt: string;
  decidedAt: string | null;
  invitedUser: {
    id: string;
    fullName: string;
    email: string;
    role: string;
  };
  invitedBy: { id: string; fullName: string };
}

export interface MyStaffInvitation {
  id: string;
  proposedRole: ProposedStaffRole;
  previousRole: string;
  status: InvitationStatus;
  createdAt: string;
  invitedBy: { id: string; fullName: string };
}

export const listStaffInvitations = async (
  status: InvitationStatus | "all" = "pending"
): Promise<StaffInvitation[]> => {
  const response = await api.get<{ invitations: StaffInvitation[] }>(
    "/admin/staff-invitations",
    { params: { status } }
  );
  return response.data.invitations;
};

export const issueStaffInvitation = async (
  userId: number,
  proposedRole: ProposedStaffRole
): Promise<StaffInvitation> => {
  const response = await api.post<StaffInvitation>("/admin/staff-invitations", {
    userId,
    proposedRole,
  });
  return response.data;
};

export const revokeStaffInvitation = async (invitationId: string): Promise<void> => {
  await api.delete(
    `/admin/staff-invitations/${encodeURIComponent(invitationId)}`
  );
};

export const listMyStaffInvitations = async (): Promise<MyStaffInvitation[]> => {
  const response = await api.get<{ invitations: MyStaffInvitation[] }>(
    "/staff-invitations/mine"
  );
  return response.data.invitations;
};

export const acceptStaffInvitation = async (
  invitationId: string
): Promise<{ role: string }> => {
  const response = await api.post<{ role: string }>(
    `/staff-invitations/${encodeURIComponent(invitationId)}/accept`
  );
  return response.data;
};

export const declineStaffInvitation = async (invitationId: string): Promise<void> => {
  await api.post(
    `/staff-invitations/${encodeURIComponent(invitationId)}/decline`
  );
};
