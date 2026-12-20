import { Router } from "express";
import type { AuthContext } from "../auth/middleware";
import {
  requireAuth,
  requireRole,
  requireVerifiedEmail,
} from "../auth/middleware";
import {
  approveParticipation,
  listParticipationNotifications,
  getOwnParticipation,
  getParticipationRequests,
  recordAttendance,
  rejectParticipation,
  removeParticipation,
  requestParticipation,
  setHostContactConsent,
  setStudentContactConsent,
} from "./participation.service";
import {
  attendanceStatusFrom,
  consentFrom,
  outingIdFrom,
  participationStatusFrom,
  studentIdFrom,
} from "./participation.validation";

export const participationRouter = Router();

participationRouter.get("/participation/notifications", requireAuth, requireRole("student"), requireVerifiedEmail, async (request, response) => {
  const auth = request.auth as AuthContext;
  response.json({ notifications: await listParticipationNotifications(auth) });
});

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
  "/:outingId/participation",
  requireAuth,
  requireRole("student"),
  requireVerifiedEmail,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const outingId = outingIdFrom(request.params.outingId);
    const participation = await getOwnParticipation(
      auth.user.userId,
      outingId,
    );

    response.status(200).json(participation);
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
  "/:outingId/participation/:studentId/attendance",
  requireAuth,
  requireRole("student"),
  requireVerifiedEmail,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const outingId = outingIdFrom(request.params.outingId);
    const studentId = studentIdFrom(request.params.studentId);
    const status = attendanceStatusFrom(request.body?.status);
    const participation = await recordAttendance(
      auth.user.userId,
      outingId,
      studentId,
      status,
    );

    response.status(200).json(participation);
  },
);

participationRouter.patch(
  "/:outingId/participation/contact-consent",
  requireAuth,
  requireRole("student"),
  requireVerifiedEmail,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const outingId = outingIdFrom(request.params.outingId);
    const consent = consentFrom(request.body?.consent);
    const participation = await setStudentContactConsent(
      auth.user.userId,
      outingId,
      consent,
    );

    response.status(200).json(participation);
  },
);

participationRouter.patch(
  "/:outingId/participation/:studentId/contact-consent",
  requireAuth,
  requireRole("student"),
  requireVerifiedEmail,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const outingId = outingIdFrom(request.params.outingId);
    const studentId = studentIdFrom(request.params.studentId);
    const consent = consentFrom(request.body?.consent);
    const participation = await setHostContactConsent(
      auth.user.userId,
      outingId,
      studentId,
      consent,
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
