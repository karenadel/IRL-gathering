import { prisma } from "../../config/prisma";
import { identityInclude, type UserWithIdentity } from "../auth/identity";

export type ProfileUpdate = {
  fullName?: string;
  gender?: string;
  contact?: string;
  academicYear?: number;
};

export function toProfile(user: UserWithIdentity) {
  return {
    id: String(user.userId),
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    gender: user.gender,
    contact: user.contact,
    academicYear: user.student?.academicYear ?? null,
  };
}

export async function updateOwnProfile(
  userId: number,
  role: string,
  update: ProfileUpdate,
): Promise<UserWithIdentity> {
  return prisma.$transaction(async (tx) => {
    const userFields = {
      ...(update.fullName !== undefined ? { fullName: update.fullName } : {}),
      ...(update.gender !== undefined ? { gender: update.gender } : {}),
      ...(update.contact !== undefined ? { contact: update.contact } : {}),
    };

    if (Object.keys(userFields).length > 0) {
      await tx.user.update({ where: { userId }, data: userFields });
    }
    if (role === "student" && update.academicYear !== undefined) {
      await tx.student.update({
        where: { userId },
        data: { academicYear: update.academicYear },
      });
    }

    return tx.user.findUniqueOrThrow({
      where: { userId },
      include: identityInclude,
    });
  });
}
