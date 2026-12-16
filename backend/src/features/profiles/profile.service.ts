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
    profilePhotoUrl: user.profilePhotoUrl,
    email: user.email,
    role: user.role,
    gender: user.gender,
    contact: user.contact,
    academicYear: user.role === "student" ? user.student?.academicYear ?? null : null,
  };
}

export async function updateOwnProfile(
  userId: number,
  update: ProfileUpdate,
): Promise<UserWithIdentity> {
  return prisma.$transaction(async (tx) => {
    // Bound inputs preserve PATCH semantics: null means the field was omitted.
    await tx.$executeRaw`CALL "irl_update_profile"(
      ${userId}::integer,
      ${update.fullName ?? null}::text,
      ${update.gender ?? null}::text,
      ${update.contact ?? null}::text,
      ${update.academicYear ?? null}::integer
    )`;

    return tx.user.findUniqueOrThrow({
      where: { userId },
      include: identityInclude,
    });
  });
}
