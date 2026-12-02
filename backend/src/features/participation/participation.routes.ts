import { Router } from "express";
import type { AuthContext } from "../auth/middleware";
import {
  requireAuth,
  requireRole,
  requireVerifiedEmail,
} from "../auth/middleware";
import {
  approveParticipation,
  getParticipationRequests,
  rejectParticipation,
  removeParticipation,
  requestParticipation,
} from "./participation.service";
import {
  outingIdFrom,
  participationStatusFrom,
  studentIdFrom,
} from "./participation.validation";

export const participationRouter = Router();

participationRouter.post(
  "/:outingId/participation",
  requireAuth,
  requireRole("student"),
  requireVerifiedEmail,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const outingId = outingIdFrom(request.params.outingId);
    const participation = await requestParticipation(auth, outingId);

    response.status(201).json(participation);
  },
);

participationRouter.delete(
  "/:outingId/participation",
  requireAuth,
  requireRole("student"),
  requireVerifiedEmail,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const outingId = outingIdFrom(request.params.outingId);
    await removeParticipation(auth.user.userId, outingId);

    response.status(204).send();
  },
);

participationRouter.get(
  "/:outingId/participation/requests",
  requireAuth,
  requireRole("student"),
  requireVerifiedEmail,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const outingId = outingIdFrom(request.params.outingId);
    const status = participationStatusFrom(request.query.status);
    const result = await getParticipationRequests(
      auth.user.userId,
      outingId,
      status,
    );

    response.status(200).json(result);
  },
);

participationRouter.patch(
  "/:outingId/participation/:studentId/approve",
  requireAuth,
  requireRole("student"),
  requireVerifiedEmail,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const outingId = outingIdFrom(request.params.outingId);
    const studentId = studentIdFrom(request.params.studentId);
    const participation = await approveParticipation(
      auth.user.userId,
      outingId,
      studentId,
    );

    response.status(200).json(participation);
  },
);

participationRouter.patch(
  "/:outingId/participation/:studentId/reject",
  requireAuth,
  requireRole("student"),
  requireVerifiedEmail,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const outingId = outingIdFrom(request.params.outingId);
    const studentId = studentIdFrom(request.params.studentId);
    const participation = await rejectParticipation(
      auth.user.userId,
      outingId,
      studentId,
    );

    response.status(200).json(participation);
  },
);
