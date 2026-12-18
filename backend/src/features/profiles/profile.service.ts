import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";
import { identityInclude, type UserWithIdentity } from "../auth/identity";

export type ProfileUpdate = {
  fullName?: string;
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

export async function getPublicStudentProfile(
  viewerUserId: number,
  targetStudentId: number,
) {
  const student = await prisma.student.findFirst({
    where: {
      userId: targetStudentId,
      user: {
        role: "student",
        deletedAt: null,
        accountState: "active",
        blocksMade: {
          none: {
            blockedUserId: viewerUserId,
          },
        },
        blocksReceived: {
          none: {
            blockingUserId: viewerUserId,
          },
        },
      },
    },
    select: {
      userId: true,
      academicYear: true,
      user: {
        select: {
          fullName: true,
          profilePhotoUrl: true,
        },
      },
      selectedInterests: {
        orderBy: {
          selectedAt: "asc",
        },
        select: {
          interest: {
            select: {
              interestId: true,
              interestName: true,
              icon: true,
              interestCategory: true,
            },
          },
        },
      },
      _count: {
        select: {
          hostedOutings: {
            where: {
              status: { not: "cancelled" },
            },
          },
        },
      },
    },
  });

  if (!student) {
    throw new AppError(404, "STUDENT_NOT_FOUND", "Student profile is unavailable");
  }

  return {
    id: String(student.userId),
    fullName: student.user.fullName,
    ...(student.user.profilePhotoUrl ? { profilePhotoUrl: student.user.profilePhotoUrl } : {}),
    academicYear: student.academicYear,
    hostedOutingsCount: student._count.hostedOutings,
    interests: student.selectedInterests.map((selection) => ({
      id: String(selection.interest.interestId),
      name: selection.interest.interestName,
      icon: selection.interest.icon,
      category: selection.interest.interestCategory,
    })),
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
      ${null}::text,
      ${update.contact ?? null}::text,
      ${update.academicYear ?? null}::integer
    )`;

    return tx.user.findUniqueOrThrow({
      where: { userId },
      include: identityInclude,
    });
  });
}
