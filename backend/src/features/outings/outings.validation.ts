import { AppError } from "../../shared/errors";
import {
  academicYearFrom,
  optionalString,
  requiredString,
} from "../auth/validation";

export type CreateOutingInput = {
  title: string;
  description: string;
  imageUrl: string | null;
  interestId: number;
  venueId: number;
  startAt: Date;
  endAt: Date;
  capacity: number;
  budgetPerPerson: number | null;
  audienceGender: string;
  minAcademicYear: number | null;
  maxAcademicYear: number | null;
};

export type DiscoveryQuery = {
  search?: string;
  interestId?: number;
  area?: string;
  maxBudget?: number;
  startDate?: Date;
  endDate?: Date;
  page: number;
};

function optionalQueryString(
  value: unknown,
  field: string,
  max: number,
): string | undefined {
  if (value === undefined || value === "") {
    return undefined;
  }

  if (typeof value !== "string") {
    throw new AppError(400, "VALIDATION_ERROR", `${field} must be a string`);
  }

  const text = value.trim();

  if (text.length > max) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      `${field} cannot exceed ${max} characters`,
    );
  }

  return text || undefined;
}

function positiveIntegerFrom(value: unknown, field: string): number {
  if (
    (typeof value !== "number" && typeof value !== "string") ||
    (typeof value === "string" && !/^[1-9][0-9]*$/.test(value))
  ) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      `${field} must be a positive integer`,
    );
  }

  const number = Number(value);

  if (!Number.isInteger(number) || number <= 0) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      `${field} must be a positive integer`,
    );
  }

  return number;
}

export function discoveryQueryFrom(
  query: Record<string, unknown>,
): DiscoveryQuery {
  const search = optionalQueryString(query.search, "search", 200);
  const area = optionalQueryString(query.area, "area", 150);
  const interestId =
    query.interestId === undefined ? undefined : Number(query.interestId);

  if (
    interestId !== undefined &&
    (!Number.isInteger(interestId) || interestId <= 0)
  ) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "interestId must be a positive integer",
    );
  }

  const maxBudget =
    query.maxBudget === undefined ? undefined : Number(query.maxBudget);

  if (
    maxBudget !== undefined &&
    (!Number.isFinite(maxBudget) || maxBudget < 0)
  ) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "maxBudget must be zero or a positive number",
    );
  }

  const startDateText = optionalQueryString(query.startDate, "startDate", 50);
  const endDateText = optionalQueryString(query.endDate, "endDate", 50);
  const startDate = startDateText ? new Date(startDateText) : undefined;
  const endDate = endDateText ? new Date(endDateText) : undefined;

  if (
    (startDate && Number.isNaN(startDate.getTime())) ||
    (endDate && Number.isNaN(endDate.getTime()))
  ) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "startDate and endDate must be valid dates",
    );
  }

  if (startDate && endDate && endDate <= startDate) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "endDate must be after startDate",
    );
  }

  const page = query.page === undefined ? 1 : Number(query.page);

  if (!Number.isInteger(page) || page < 1) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "page must be a positive integer",
    );
  }

  return {
    search,
    interestId,
    area,
    maxBudget,
    startDate,
    endDate,
    page,
  };
}

export function createOutingInputFrom(value: unknown): CreateOutingInput {
  const body = value as Record<string, unknown> | undefined;
  // title and description are required !
  const title = requiredString(body?.title, "title", 200);
  const description = requiredString(body?.description, "description", 5000);
  const imageUrl = optionalString(body?.imageUrl, "imageUrl", 2048);

  if (imageUrl) {
    try {
      const url = new URL(imageUrl);

      if (url.protocol !== "http:" && url.protocol !== "https:") {
        throw new Error();
      }
    } catch {
      throw new AppError(
        400,
        "INVALID_IMAGE_URL",
        "imageUrl must be a valid HTTP or HTTPS URL",
      );
    }
  }

  const interestId = positiveIntegerFrom(body?.interestId, "interestId");
  const venueId = positiveIntegerFrom(body?.venueId, "venueId");

  const startAt = new Date(requiredString(body?.startAt, "startAt", 50));
  const endAt = new Date(requiredString(body?.endAt, "endAt", 50));

  if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime())) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Start and end times must be valid",
    );
  }

  if (startAt <= new Date()) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "The outing must start in the future",
    );
  }

  if (endAt <= startAt) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "End time must be after start time",
    );
  }

  const capacity = positiveIntegerFrom(body?.capacity, "capacity");

  const budgetPerPerson =
    body?.budgetPerPerson === undefined ||
    body?.budgetPerPerson === null ||
    body?.budgetPerPerson === ""
      ? null
      : Number(body.budgetPerPerson);

  if (
    budgetPerPerson !== null &&
    (!Number.isFinite(budgetPerPerson) || budgetPerPerson < 0)
  ) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "budgetPerPerson must be zero or a positive number",
    );
  }

  const audienceGender = body?.audienceGender ?? "all";

  if (
    typeof audienceGender !== "string" ||
    !["all", "female", "male"].includes(audienceGender)
  ) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "audienceGender must be all, female or male",
    );
  }

  const minAcademicYear =
    body?.minAcademicYear === undefined ||
    body?.minAcademicYear === null ||
    body?.minAcademicYear === ""
      ? null
      : academicYearFrom(body.minAcademicYear);

  const maxAcademicYear =
    body?.maxAcademicYear === undefined ||
    body?.maxAcademicYear === null ||
    body?.maxAcademicYear === ""
      ? null
      : academicYearFrom(body.maxAcademicYear);

  if ((minAcademicYear === null) !== (maxAcademicYear === null)) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Both minimum and maximum academic years are required",
    );
  }

  if (
    minAcademicYear !== null &&
    maxAcademicYear !== null &&
    minAcademicYear > maxAcademicYear
  ) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Minimum academic year cannot exceed maximum academic year",
    );
  }

  return {
    title,
    description,
    imageUrl,
    interestId,
    venueId,
    startAt,
    endAt,
    capacity,
    budgetPerPerson,
    audienceGender,
    minAcademicYear,
    maxAcademicYear,
  };
}
