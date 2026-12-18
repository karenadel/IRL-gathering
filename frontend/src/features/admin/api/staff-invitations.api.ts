import api, { getSharedData } from "../../../api/client";

export type ProposedStaffRole = "moderator" | "administrator";
export type InvitationStatus = "pending" | "accepted" | "declined" | "revoked";
export type StaffSignupInvitationStatus = "pending" | "claimed" | "revoked";

export interface StaffSignupInvitation {
  id: string;
  email: string;
  proposedRole: ProposedStaffRole;
  status: StaffSignupInvitationStatus;
  createdAt: string;
  claimedAt: string | null;
}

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
  const response = await getSharedData<{ invitations: MyStaffInvitation[] }>("/staff-invitations/mine");
  return response.invitations;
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

export const listStaffSignupInvitations = async (): Promise<
  StaffSignupInvitation[]
> => {
  const response = await api.get<{ invitations: StaffSignupInvitation[] }>(
    "/admin/staff"
  );
  return response.data.invitations;
};

export const createStaffSignupInvitation = async (
  email: string,
  proposedRole: ProposedStaffRole
): Promise<{
  id: string;
  email: string;
  proposedRole: ProposedStaffRole;
  status: "pending";
}> => {
  const response = await api.post<{
    id: string;
    email: string;
    proposedRole: ProposedStaffRole;
    status: "pending";
  }>("/admin/staff", { email, proposedRole });
  return response.data;
};

export const resendStaffSignupInvitation = async (
  invitationId: string
): Promise<{
  id: string;
  email: string;
  proposedRole: ProposedStaffRole;
  status: "pending";
}> => {
  const response = await api.post<{
    id: string;
    email: string;
    proposedRole: ProposedStaffRole;
    status: "pending";
  }>(`/admin/staff/${encodeURIComponent(invitationId)}/resend`);
  return response.data;
};

export const revokeStaffSignupInvitation = async (
  invitationId: string
): Promise<void> => {
  await api.delete(`/admin/staff/${encodeURIComponent(invitationId)}`);
};
