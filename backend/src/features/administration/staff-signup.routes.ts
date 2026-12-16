import { randomBytes } from "node:crypto";
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { prisma } from "../../config/prisma";
import { env } from "../../config/env";
import { AppError } from "../../shared/errors";
import { requireAuth, requireRole, requireVerifiedEmail, type AuthContext } from "../auth/middleware";
import { issueVerificationCode } from "../auth/email-verification.service";
import { sendMail } from "../auth/mailer";
import { hashPassword } from "../auth/password";
import { identityInclude, toIdentity } from "../auth/identity";
import { createSessionData, setSessionCookie } from "../auth/session";
import { sha256Hex } from "../auth/tokens";
import { canonicalEmail, contactFrom, fullNameFrom, genderFrom, passwordFrom } from "../auth/validation";

export const adminStaffSignupRouter = Router();
export const staffSignupRouter = Router();
const signupLimit = rateLimit({ windowMs: 15 * 60_000, limit: 10, standardHeaders: true,
  legacyHeaders: false, message: { error: { code: "TOO_MANY_REQUESTS", message: "Try again later" } } });
const inviteLimit = rateLimit({ windowMs: 60 * 60_000, limit: 10,
  keyGenerator: (request) => String(request.auth?.user.userId),
  standardHeaders: true, legacyHeaders: false,
  message: { error: { code: "TOO_MANY_REQUESTS", message: "Too many staff invitations" } } });

function signupOrigin(): string {
  const origin = process.env.STAFF_SIGNUP_ORIGIN ?? env.allowedOrigins[0];
  if (!origin || !/^https?:\/\/[^/]+$/.test(origin)) {
    throw new AppError(503, "MAIL_UNAVAILABLE", "Staff signup origin is not configured");
  }
  return origin;
}

function invitationIdFrom(raw: unknown): number {
  const id = typeof raw === "string" && /^[1-9]\d*$/.test(raw) ? Number(raw) : NaN;
  if (!Number.isSafeInteger(id)) throw new AppError(400, "VALIDATION_ERROR", "Invalid invitation ID");
  return id;
}

async function mailSignupLink(email: string, proposedRole: string, token: string) {
  await sendMail({
    to: email, subject: "IRL staff invitation",
    text: `You were invited to join IRL staff as a ${proposedRole}.\nOpen ${signupOrigin()}/staff-signup?token=${token} to create your account. Verify your email and accept the invitation before staff access starts.\nIf you did not expect this, ignore this message.`,
  });
}

adminStaffSignupRouter.get("/staff", requireAuth, requireRole("administrator"), requireVerifiedEmail,
  async (_request, response) => {
    const rows = await prisma.staffSignupInvitation.findMany({
      orderBy: [{ createdAt: "desc" }, { invitationId: "desc" }], take: 100,
      select: { invitationId: true, email: true, proposedRole: true, status: true, createdAt: true, claimedAt: true },
    });
    response.json({ invitations: rows.map((row) => ({
      id: String(row.invitationId), email: row.email, proposedRole: row.proposedRole,
      status: row.status, createdAt: row.createdAt, claimedAt: row.claimedAt,
    })) });
  });

adminStaffSignupRouter.delete("/staff/:invitationId", requireAuth, requireRole("administrator"), requireVerifiedEmail,
  async (request, response) => {
    const id = invitationIdFrom(request.params.invitationId);
    const changed = await prisma.staffSignupInvitation.updateMany({
      where: { invitationId: id, status: "pending" }, data: { status: "revoked" },
    });
    if (!changed.count) throw new AppError(409, "INVITATION_NOT_PENDING", "Invitation not pending or not found");
    response.json({ id: String(id), status: "revoked" });
  });

adminStaffSignupRouter.post("/staff/:invitationId/resend",
  requireAuth, requireRole("administrator"), requireVerifiedEmail, inviteLimit,
  async (request, response) => {
    const invitationId = invitationIdFrom(request.params.invitationId);
    const token = randomBytes(32).toString("hex");
    // Rotate under the same lock that signup uses; a claimed/revoked link
    // can never become pending again through resend.
    const invite = await prisma.$transaction(async (tx) => {
      const [locked] = await tx.$queryRaw<{ invitationId: number }[]>`
        SELECT "invitationId" FROM "StaffSignupInvitation"
        WHERE "invitationId" = ${invitationId} FOR UPDATE
      `;
      if (!locked) throw new AppError(404, "INVITATION_NOT_FOUND", "Invitation unavailable");
      const row = await tx.staffSignupInvitation.findUniqueOrThrow({ where: { invitationId } });
      if (row.status !== "pending") throw new AppError(409, "INVITATION_NOT_PENDING", "Only unused invitations can be resent");
      if (await tx.user.findUnique({ where: { email: row.email }, select: { userId: true } })) {
        throw new AppError(409, "EMAIL_TAKEN", "An account already uses this address");
      }
      await tx.staffSignupInvitation.update({ where: { invitationId }, data: { tokenHash: sha256Hex(token) } });
      return row;
    });
    try {
      await mailSignupLink(invite.email, invite.proposedRole, token);
    } catch (error) {
      await prisma.staffSignupInvitation.updateMany({
        where: { invitationId, status: "pending", tokenHash: sha256Hex(token) },
        data: { status: "revoked" },
      });
      throw error;
    }
    response.json({ id: String(invitationId), email: invite.email, proposedRole: invite.proposedRole, status: "pending" });
  });

adminStaffSignupRouter.post("/staff", requireAuth, requireRole("administrator"), requireVerifiedEmail, inviteLimit,
  async (request, response) => {
    const body = request.body as Record<string, unknown> | undefined;
    if (!body || Object.keys(body).some((key) => !["email", "proposedRole"].includes(key))) {
      throw new AppError(400, "VALIDATION_ERROR", "Only email and proposedRole are allowed");
    }
    const email = canonicalEmail(body.email);
    if (body.proposedRole !== "moderator" && body.proposedRole !== "administrator") {
      throw new AppError(400, "VALIDATION_ERROR", "proposedRole must be moderator or administrator");
    }
    if (await prisma.user.findUnique({ where: { email }, select: { userId: true } })) {
      throw new AppError(409, "EMAIL_TAKEN", "Invite an existing account through staff invitations");
    }
    const token = randomBytes(32).toString("hex");
    const actorId = (request.auth as AuthContext).user.userId;
    let invite;
    try {
      invite = await prisma.staffSignupInvitation.create({
        data: { email, proposedRole: body.proposedRole, invitedByAdminId: actorId, tokenHash: sha256Hex(token) },
      });
    } catch (error) {
      if (typeof error === "object" && error !== null && "code" in error && (error.code === "P2002" || error.code === "23505")) {
        throw new AppError(409, "INVITATION_EXISTS", "This email already has a pending staff signup invitation");
      }
      throw error;
    }
    // A signup link is a secret. Only the addressed mailbox receives it.
    try {
      await mailSignupLink(email, body.proposedRole, token);
    } catch (error) {
      await prisma.staffSignupInvitation.deleteMany({ where: { invitationId: invite.invitationId, status: "pending" } });
      throw error;
    }
    response.status(201).json({ id: String(invite.invitationId), email, proposedRole: body.proposedRole, status: "pending" });
  });

staffSignupRouter.get("/:token", signupLimit, async (request, response) => {
  const token = request.params.token;
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) throw new AppError(404, "INVITATION_NOT_FOUND", "Invitation unavailable");
  const invite = await prisma.staffSignupInvitation.findUnique({ where: { tokenHash: sha256Hex(token) } });
  if (!invite || invite.status !== "pending") throw new AppError(404, "INVITATION_NOT_FOUND", "Invitation unavailable");
  response.setHeader("Cache-Control", "no-store");
  response.json({ email: invite.email, proposedRole: invite.proposedRole });
});

staffSignupRouter.post("/:token", signupLimit, async (request, response) => {
  const token = request.params.token;
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) throw new AppError(404, "INVITATION_NOT_FOUND", "Invitation unavailable");
  const body = request.body as Record<string, unknown> | undefined;
  if (!body || Object.keys(body).some((key) => !["fullName", "contact", "gender", "password"].includes(key))) {
    throw new AppError(400, "VALIDATION_ERROR", "Only signup details are allowed");
  }
  const fullName = fullNameFrom(body.fullName);
  const contact = contactFrom(body.contact);
  const gender = genderFrom(body.gender);
  const passwordHash = await hashPassword(passwordFrom(body.password));
  const session = createSessionData();
  let result;
  try {
    result = await prisma.$transaction(async (tx) => {
    const [invite] = await tx.$queryRaw<{ invitationId: number }[]>`
      SELECT "invitationId" FROM "StaffSignupInvitation"
      WHERE "tokenHash" = ${sha256Hex(token)} FOR UPDATE
    `;
    if (!invite) throw new AppError(404, "INVITATION_NOT_FOUND", "Invitation unavailable");
    const row = await tx.staffSignupInvitation.findUniqueOrThrow({ where: { invitationId: invite.invitationId } });
    if (row.status !== "pending") throw new AppError(409, "INVITATION_NOT_PENDING", "Invitation already used");
    const inviter = await tx.user.findUnique({ where: { userId: row.invitedByAdminId } });
    if (!inviter || inviter.role !== "administrator" || inviter.accountState !== "active" || inviter.deletedAt) {
      throw new AppError(409, "INVITATION_NOT_PENDING", "The inviting administrator is unavailable");
    }
    if (await tx.user.findUnique({ where: { email: row.email } })) throw new AppError(409, "EMAIL_TAKEN", "Account already exists");
    // Organizer is only a temporary, unverified ordinary role. Its empty
    // subtype is retained for history when the recipient accepts staff access.
    const user = await tx.user.create({ data: {
      fullName, contact, gender, email: row.email, passwordHash, role: "organizer",
    } });
    await tx.organizer.create({ data: { userId: user.userId } });
    await tx.staffInvitation.create({ data: {
      invitedUserId: user.userId, invitedByAdminId: row.invitedByAdminId,
      previousRole: "organizer", proposedRole: row.proposedRole,
    } });
    await tx.session.create({ data: { userId: user.userId, tokenHash: session.tokenHash, expiresAt: session.expiresAt } });
    await tx.staffSignupInvitation.update({ where: { invitationId: row.invitationId },
      data: { status: "claimed", claimedAt: new Date(), claimedUserId: user.userId } });
      return user;
    });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error &&
      (error.code === "P2002" || error.code === "23505")) {
      throw new AppError(409, "EMAIL_TAKEN", "Account or pending invitation already exists");
    }
    throw error;
  }
  let emailVerification: "sent" | "failed" = "sent";
  let retryAfterSeconds = 0;
  try {
    const sent = await issueVerificationCode({ userId: result.userId, email: result.email });
    retryAfterSeconds = sent.retryAfterSeconds;
  } catch {
    emailVerification = "failed";
  }
  const identity = await prisma.user.findUniqueOrThrow({ where: { userId: result.userId }, include: identityInclude });
  setSessionCookie(response, session);
  response.status(201).json({ user: toIdentity(identity),
    emailVerification: { status: emailVerification, retryAfterSeconds } });
});
