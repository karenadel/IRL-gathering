import { AppError } from "../../shared/errors";
import { outingIdFrom } from "../outings/outings.validation";

export type ParticipationStatus = "pending" | "accepted" | "rejected";
export type AttendanceStatus = "attended" | "no_show";

const PARTICIPATION_STATUSES = new Set<ParticipationStatus>([
  "pending",
  "accepted",
  "rejected",
]);

const ATTENDANCE_STATUSES = new Set<AttendanceStatus>([
  "attended",
  "no_show",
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
      "status must be pending, accepted or rejected",
    );
  }

  return value as ParticipationStatus;
}

export function attendanceStatusFrom(value: unknown): AttendanceStatus {
  if (
    typeof value !== "string" ||
    !ATTENDANCE_STATUSES.has(value as AttendanceStatus)
  ) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "status must be attended or no_show",
    );
  }

  return value as AttendanceStatus;
}

export function consentFrom(value: unknown): boolean {
  if (typeof value !== "boolean") {
    throw new AppError(400, "VALIDATION_ERROR", "consent must be a boolean");
  }

  return value;
}
