import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";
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
    academicYear: student.academicYear,
    hostedOutingsCount: student._count.hostedOutings,
    interests: student.selectedInterests.map((selection) => ({
      id: String(selection.interest.interestId),
      name: selection.interest.interestName,
      category: selection.interest.interestCategory,
    })),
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
