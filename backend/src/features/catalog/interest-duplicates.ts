import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";

export function interestAlreadyExists(): AppError {
  return new AppError(409, "INTEREST_ALREADY_EXISTS", "An interest with this name already exists");
}

// The read gives a useful response for existing rows; the unique index is
// still required because two student/admin submissions can pass this read.
export async function assertInterestNameAvailable(
  name: string,
  excludeInterestId?: number,
): Promise<void> {
  const existing = await prisma.interest.findFirst({
    where: {
      interestName: { equals: name, mode: "insensitive" },
      ...(excludeInterestId === undefined ? {} : { interestId: { not: excludeInterestId } }),
    },
    select: { interestId: true },
  });
  if (existing) throw interestAlreadyExists();
}

export function rethrowInterestCreateError(error: unknown): never {
  if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
    throw interestAlreadyExists();
  }
  throw error;
}
