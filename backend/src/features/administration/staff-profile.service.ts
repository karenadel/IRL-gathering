import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";
import { contactFrom, fullNameFrom, genderFrom } from "../auth/validation";

export function staffProfileInput(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new AppError(400, "VALIDATION_ERROR", "Provide staff profile fields");
  }
  const input = value as Record<string, unknown>;
  const keys = Object.keys(input);
  if (!keys.length || keys.some((key) => !["fullName", "contact", "gender"].includes(key))) {
    throw new AppError(400, "VALIDATION_ERROR", "Only fullName, contact and gender can be edited");
  }
  return {
    ...(input.fullName !== undefined ? { fullName: fullNameFrom(input.fullName) } : {}),
    ...(input.contact !== undefined ? { contact: contactFrom(input.contact) } : {}),
    ...(input.gender !== undefined ? { gender: genderFrom(input.gender) } : {}),
  };
}

export async function updateStaffProfile(actorId: number, targetId: number, data: ReturnType<typeof staffProfileInput>) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "userId" FROM "User" WHERE "userId" = ${targetId} FOR UPDATE`;
    const [actor, target] = await Promise.all([
      tx.user.findUnique({ where: { userId: actorId }, include: { administrator: true } }),
      tx.user.findUnique({ where: { userId: targetId }, include: { administrator: true, moderator: true } }),
    ]);
    if (!target) throw new AppError(404, "USER_NOT_FOUND", "Staff member not found");
    if (!actor || actor.role !== "administrator" || actor.accountState !== "active" ||
      actor.deletedAt || !actor.administrator) {
      throw new AppError(403, "ROLE_FORBIDDEN", "An active administrator is required");
    }
    if (target.deletedAt || target.administrator?.isAbsolute ||
      (target.role === "administrator" && !actor.administrator.isAbsolute) ||
      (target.role !== "administrator" && (target.role !== "moderator" || target.moderator?.approvalStatus !== "approved"))) {
      throw new AppError(403, "STAFF_EDIT_FORBIDDEN", "This staff account cannot be edited");
    }
    const updated = await tx.user.update({ where: { userId: targetId }, data,
      select: { userId: true, fullName: true, email: true, contact: true, gender: true, role: true } });
    return { staff: { id: String(updated.userId), fullName: updated.fullName, email: updated.email,
      contact: updated.contact, gender: updated.gender, role: updated.role } };
  });
}
