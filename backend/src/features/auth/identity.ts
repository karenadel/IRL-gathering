import type { Prisma } from "../../../generated/prisma/client";

export const identityInclude = {
  student: true,
  organizer: { include: { organization: true } },
  claimedSignupInvitation: { select: { status: true } },
  receivedStaffInvitations: { where: { status: "pending" }, select: { invitationId: true } },
  moderator: true,
  // The signed-in user may learn whether they are the one absolute admin;
  // this flag is never included in other users' public identity payloads.
  administrator: { select: { isAbsolute: true } },
} satisfies Prisma.UserInclude;

export type UserWithIdentity = Prisma.UserGetPayload<{ include: typeof identityInclude }>;
// removes sensitive data, keep public only
export type PublicIdentity = {
  id: string;
  fullName: string;
  profilePhotoUrl: string | null;
  email: string;
  role: string;
  accountState: string;
  emailVerified: boolean;
  academicYear: number | null;
  onboardingComplete: boolean;
  moderatorApprovalStatus: string | null;
  isAbsolute: boolean;
};

export function toIdentity(user: UserWithIdentity): PublicIdentity {
  const onboardingComplete =
    user.role === "student"
      ? Boolean(user.student?.onboardingCompletedAt)  //give rule only when he finishes onboarding
      : user.role === "organizer"
        ? Boolean(user.organizer?.organization ||
          (user.claimedSignupInvitation?.status === "claimed" && user.receivedStaffInvitations.length > 0))
        : false;

  return {
    id: String(user.userId),
    fullName: user.fullName,
    profilePhotoUrl: user.profilePhotoUrl,
    email: user.email,
    role: user.role,
    accountState: user.accountState,
    emailVerified: Boolean(user.emailVerifiedAt),
    academicYear: user.role === "student" ? user.student?.academicYear ?? null : null,
    onboardingComplete,
    moderatorApprovalStatus: user.role === "moderator" ? user.moderator?.approvalStatus ?? null : null,
    isAbsolute: user.administrator?.isAbsolute ?? false,
  };
}
