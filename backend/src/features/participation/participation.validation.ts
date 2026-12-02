import { AppError } from "../../shared/errors";
import { outingIdFrom } from "../outings/outings.validation";

export type ParticipationStatus = "pending" | "approved" | "rejected";

const PARTICIPATION_STATUSES = new Set<ParticipationStatus>([
  "pending",
  "approved",
  "rejected",
]);

export { outingIdFrom };

export function studentIdFrom(value: unknown): number {
  if (typeof value !== "string" || !/^[1-9][0-9]*$/.test(value)) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "studentId must be a positive integer",
    );
  }

  const studentId = Number(value);
  if (!Number.isInteger(studentId) || studentId < 1) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "studentId must be a positive integer",
    );
  }

  return studentId;
}

export function participationStatusFrom(
  value: unknown,
): ParticipationStatus | undefined {
  if (value === undefined) return undefined;

  if (
    typeof value !== "string" ||
    !PARTICIPATION_STATUSES.has(value as ParticipationStatus)
  ) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "status must be pending, approved or rejected",
    );
  }

  return value as ParticipationStatus;
}
