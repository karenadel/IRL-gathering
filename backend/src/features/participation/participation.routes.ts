import { Router } from "express";
import { prisma } from "../../config/prisma";
import { visibleOutingWhere } from "../outings/outings.service";
import type { AuthContext } from "../auth/middleware";
import {
  requireAuth,
  requireRole,
  requireVerifiedEmail,
} from "../auth/middleware";
import {
  approveParticipation,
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
  const rows = await prisma.participation.findMany({
    where: { joinStatus: "pending", student: { user: { deletedAt: null } }, outing: { hostStudentId: auth.user.userId, removedAt: null, status: "open", startAt: { gt: new Date() } } },
    orderBy: [{ requestedAt: "desc" }, { studentId: "desc" }], take: 100,
    select: { studentId: true, outingId: true, requestedAt: true, student: { select: { user: { select: { fullName: true } } } }, outing: { select: { title: true } } },
  });
  const decisions = await prisma.participation.findMany({
    where: {
      studentId: auth.user.userId,
      joinStatus: { in: ["accepted", "rejected"] },
      decisionAt: { not: null },
      outing: { ...visibleOutingWhere(auth), removedAt: null },
    },
    orderBy: [{ decisionAt: "desc" }, { outingId: "desc" }], take: 100,
    select: { outingId: true, joinStatus: true, decisionAt: true, outing: { select: { title: true } } },
  });
  const notifications = [
    ...rows.map(row => ({ id: `join:${row.outingId}:${row.studentId}:${row.requestedAt.toISOString()}`, kind: "join_request", title: "New join request", detail: `${row.student.user.fullName} wants to join ${row.outing.title}`, href: `/student/outings?requests=${row.outingId}`, date: row.requestedAt.toISOString() })),
    ...decisions.map(row => ({
      id: `join-decision:${row.outingId}:${row.joinStatus}:${row.decisionAt!.toISOString()}`,
      kind: row.joinStatus === "accepted" ? "join_accepted" : "join_rejected",
      title: row.joinStatus === "accepted" ? "You're going! Request accepted" : "Join request declined",
      detail: `Your request to join ${row.outing.title} was ${row.joinStatus === "accepted" ? "accepted" : "declined"}.`,
      href: `/student/outings/${row.outingId}`, date: row.decisionAt!.toISOString(),
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));
  response.json({ notifications });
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
