import { Router } from "express";
import type { AuthContext } from "../auth/middleware";
import { requireAuth, requireRole, requireVerifiedEmail } from "../auth/middleware";
import { staffProfileInput, updateStaffProfile } from "./staff-profile.service";
import {
  acceptInvitation, declineInvitation, invitationIdFrom, invitationInputFrom,
  invitationStatusFilter, issueInvitation, listInvitations, listMyInvitations,
  revokeInvitation,
} from "./staff-invitations.service";

export const adminStaffInvitationsRouter = Router();
adminStaffInvitationsRouter.use(requireAuth, requireRole("administrator"), requireVerifiedEmail);

adminStaffInvitationsRouter.patch("/staff/:userId", async (request, response) => {
  const id = invitationIdFrom(request.params.userId);
  response.json(await updateStaffProfile((request.auth as AuthContext).user.userId, id, staffProfileInput(request.body)));
});

adminStaffInvitationsRouter.get("/staff-invitations", async (request, response) => {
  response.json({ invitations: await listInvitations(invitationStatusFilter(request.query.status)) });
});

adminStaffInvitationsRouter.post("/staff-invitations", async (request, response) => {
  response.status(201).json(await issueInvitation(request.auth as AuthContext, invitationInputFrom(request.body)));
});

adminStaffInvitationsRouter.delete("/staff-invitations/:invitationId", async (request, response) => {
  response.json(await revokeInvitation(request.auth as AuthContext, invitationIdFrom(request.params.invitationId)));
});

export const staffInvitationsRouter = Router();
staffInvitationsRouter.use(requireAuth, requireVerifiedEmail);

staffInvitationsRouter.get("/mine", async (request, response) => {
  response.json({ invitations: await listMyInvitations(request.auth as AuthContext) });
});

staffInvitationsRouter.post("/:invitationId/accept", async (request, response) => {
  response.json(await acceptInvitation(request.auth as AuthContext, invitationIdFrom(request.params.invitationId)));
});

staffInvitationsRouter.post("/:invitationId/decline", async (request, response) => {
  response.json(await declineInvitation(request.auth as AuthContext, invitationIdFrom(request.params.invitationId)));
});
