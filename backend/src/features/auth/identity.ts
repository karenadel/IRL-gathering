import type { Prisma } from "../../../generated/prisma/client";

export const identityInclude = {
  student: true,
  organizer: { include: { organization: true } },
  moderator: true,
} satisfies Prisma.UserInclude;

export type UserWithIdentity = Prisma.UserGetPayload<{ include: typeof identityInclude }>;
// removes sensitive data, keep public only
export type PublicIdentity = {
  id: string;
  fullName: string;
  email: string;
  role: string;
  accountState: string;
  emailVerified: boolean;
  academicYear: number | null;
  onboardingComplete: boolean;
  moderatorApprovalStatus: string | null;
};

export function toIdentity(user: UserWithIdentity): PublicIdentity {
  const onboardingComplete =
    user.role === "student"
      ? Boolean(user.student?.onboardingCompletedAt)  //give rule only when he finishes onboarding
      : user.role === "organizer"
        ? Boolean(user.organizer?.organization)
        : false;

  return {
    id: String(user.userId),
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    accountState: user.accountState,
    emailVerified: Boolean(user.emailVerifiedAt),
    academicYear: user.student?.academicYear ?? null,
    onboardingComplete,
    moderatorApprovalStatus: user.moderator?.approvalStatus ?? null,
  };
}
