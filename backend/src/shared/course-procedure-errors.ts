import { AppError } from "./errors";

const procedureErrors = [
  [
    "IRLG_OUTING_NOT_FOUND",
    () => new AppError(404, "OUTING_NOT_FOUND", "Outing does not exist"),
  ],
  [
    "IRLG_SAVED_OUTING_STATE_CONFLICT",
    () =>
      new AppError(
        409,
        "OUTING_STATE_CONFLICT",
        "A cancelled outing cannot be saved",
      ),
  ],
  [
    "IRLG_OUTING_FORBIDDEN",
    () =>
      new AppError(
        403,
        "OUTING_FORBIDDEN",
        "Only the outing host can manage participation requests",
      ),
  ],
  [
    "IRLG_OUTING_STATE_CONFLICT",
    () => new AppError(409, "OUTING_STATE_CONFLICT", "The outing must be open"),
  ],
  [
    "IRLG_OUTING_TIME_CONFLICT",
    () =>
      new AppError(
        409,
        "OUTING_TIME_CONFLICT",
        "The outing has already started",
      ),
  ],
  [
    "IRLG_PARTICIPATION_NOT_FOUND",
    () =>
      new AppError(
        404,
        "PARTICIPATION_NOT_FOUND",
        "Participation does not exist",
      ),
  ],
  [
    "IRLG_PARTICIPATION_STATE_CONFLICT",
    () =>
      new AppError(
        409,
        "PARTICIPATION_STATE_CONFLICT",
        "Only pending participation can be accepted",
      ),
  ],
  [
    "IRLG_OUTING_CAPACITY_CONFLICT",
    () =>
      new AppError(409, "OUTING_CAPACITY_CONFLICT", "The outing is at capacity"),
  ],
] as const;

export function rethrowCourseProcedureError(error: unknown): never {
  let serialized = String(error);
  try {
    serialized += ` ${JSON.stringify(error)}`;
  } catch {
    // String(error) still carries Prisma's database error message.
  }

  for (const [marker, createError] of procedureErrors) {
    if (serialized.includes(marker)) {
      throw createError();
    }
  }

  throw error;
}
