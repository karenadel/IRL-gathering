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

export type DiscoverySort = "soonest" | "latest" | "budget_asc" | "budget_desc";

export type DiscoveryQuery = {
  search?: string;
  interestId?: number;
  category?: string;
  venueId?: number;
  area?: string;
  minBudget?: number;
  maxBudget?: number;
  freeOnly?: boolean;
  audience?: "all" | "female" | "male";
  availableOnly?: boolean;
  sort: DiscoverySort;
  startDate?: Date;
  endDate?: Date;
  page: number;
};

export type RecommendationQuery = {
  page: number;
};

export type HostingQuery = {
  scope: "all" | "upcoming" | "completed" | "cancelled";
  page: number;
};

export type UpdateOutingInput = {
  title?: string;
  description?: string;
  imageUrl?: string | null;
  interestId?: number;
  venueId?: number;
  startAt?: Date;
  endAt?: Date;
  budgetPerPerson?: number | null;
  capacity?: number;
  audienceGender?: string;
  minAcademicYear?: number | null;
  maxAcademicYear?: number | null;
};

const UPDATE_OUTING_FIELDS = new Set([
  "title",
  "description",
  "imageUrl",
  "interestId",
  "venueId",
  "startAt",
  "endAt",
  "budgetPerPerson",
  "capacity",
  "audienceGender",
  "minAcademicYear",
  "maxAcademicYear",
]);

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

export function outingIdFrom(value: unknown): number {
  return positiveIntegerFrom(value, "outingId");
}

function optionalQueryBoolean(
  value: unknown,
  field: string,
): boolean | undefined {
  if (value === undefined || value === "") {
    return undefined;
  }

  if (value === "true" || value === true) {
    return true;
  }

  if (value === "false" || value === false) {
    return false;
  }

  throw new AppError(
    400,
    "VALIDATION_ERROR",
    `${field} must be true or false`,
  );
}

export function discoveryQueryFrom(
  query: Record<string, unknown>,
): DiscoveryQuery {
  const search = optionalQueryString(query.search, "search", 200);
  const category = optionalQueryString(query.category, "category", 100);
  const area = optionalQueryString(query.area, "area", 150);

  const interestId =
    query.interestId === undefined || query.interestId === ""
      ? undefined
      : positiveIntegerFrom(query.interestId, "interestId");

  const venueId =
    query.venueId === undefined || query.venueId === ""
      ? undefined
      : positiveIntegerFrom(query.venueId, "venueId");

  const minBudget =
    query.minBudget === undefined || query.minBudget === ""
      ? undefined
      : Number(query.minBudget);

  if (
    minBudget !== undefined &&
    (!Number.isFinite(minBudget) || minBudget < 0)
  ) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "minBudget must be zero or a positive number",
    );
  }

  const maxBudget =
    query.maxBudget === undefined || query.maxBudget === ""
      ? undefined
      : Number(query.maxBudget);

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

  if (
    minBudget !== undefined &&
    maxBudget !== undefined &&
    minBudget > maxBudget
  ) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "minBudget cannot exceed maxBudget",
    );
  }

  const freeOnly = optionalQueryBoolean(query.freeOnly, "freeOnly");
  const availableOnly = optionalQueryBoolean(query.availableOnly, "availableOnly");

  const rawAudience = optionalQueryString(query.audience, "audience", 20);
  if (
    rawAudience !== undefined &&
    !["all", "female", "male"].includes(rawAudience)
  ) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "audience must be all, female or male",
    );
  }
  const audience = rawAudience as DiscoveryQuery["audience"];

  const rawSort = optionalQueryString(query.sort, "sort", 30) ?? "soonest";
  if (
    !["soonest", "latest", "budget_asc", "budget_desc"].includes(rawSort)
  ) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "sort must be soonest, latest, budget_asc or budget_desc",
    );
  }
  const sort = rawSort as DiscoverySort;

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
    category,
    venueId,
    area,
    minBudget,
    maxBudget,
    freeOnly,
    audience,
    availableOnly,
    sort,
    startDate,
    endDate,
    page,
  };
}

export function recommendationQueryFrom(
  query: Record<string, unknown>,
): RecommendationQuery {
  const page = query.page === undefined ? 1 : Number(query.page);

  if (!Number.isInteger(page) || page < 1) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "page must be a positive integer",
    );
  }

  return { page };
}

export function hostingQueryFrom(
  query: Record<string, unknown>,
): HostingQuery {
  const scope = query.scope ?? "all";

  if (
    typeof scope !== "string" ||
    !["all", "upcoming", "completed", "cancelled"].includes(scope)
  ) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "scope must be all, upcoming, completed or cancelled",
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

  return { scope: scope as HostingQuery["scope"], page };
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

  const budgetPerPersonValue = body?.budgetPerPerson;
  const budgetPerPerson =
    budgetPerPersonValue === undefined ||
    budgetPerPersonValue === null ||
    budgetPerPersonValue === ""
      ? null
      : typeof budgetPerPersonValue === "number" ||
          (typeof budgetPerPersonValue === "string" &&
            budgetPerPersonValue.trim() !== "")
        ? Number(budgetPerPersonValue)
        : Number.NaN;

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

export function updateOutingInputFrom(value: unknown): UpdateOutingInput {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Request body must be an object",
    );
  }

  const body = value as Record<string, unknown>;
  const fields = Object.keys(body);

  if (fields.length === 0) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "At least one outing field is required",
    );
  }

  const unknownField = fields.find((field) => !UPDATE_OUTING_FIELDS.has(field));
  if (unknownField) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      `${unknownField} cannot be updated`,
    );
  }

  const input: UpdateOutingInput = {};

  if (Object.hasOwn(body, "title")) {
    input.title = requiredString(body.title, "title", 200);
  }

  if (Object.hasOwn(body, "description")) {
    input.description = requiredString(body.description, "description", 5000);
  }

  if (Object.hasOwn(body, "imageUrl")) {
    if (body.imageUrl === null) {
      input.imageUrl = null;
    } else {
      if (typeof body.imageUrl !== "string") {
        throw new AppError(
          400,
          "VALIDATION_ERROR",
          "imageUrl must be a string or null",
        );
      }

      const imageUrl = body.imageUrl.trim();
      if (imageUrl.length === 0 || imageUrl.length > 2048) {
        throw new AppError(
          400,
          "VALIDATION_ERROR",
          "imageUrl must be a valid HTTP or HTTPS URL",
        );
      }

      try {
        const url = new URL(imageUrl);
        if (url.protocol !== "http:" && url.protocol !== "https:") {
          throw new Error();
        }
      } catch {
        throw new AppError(
          400,
          "VALIDATION_ERROR",
          "imageUrl must be a valid HTTP or HTTPS URL",
        );
      }

      input.imageUrl = imageUrl;
    }
  }

  if (Object.hasOwn(body, "interestId")) {
    input.interestId = positiveIntegerFrom(body.interestId, "interestId");
  }

  if (Object.hasOwn(body, "venueId")) {
    input.venueId = positiveIntegerFrom(body.venueId, "venueId");
  }

  if (Object.hasOwn(body, "startAt")) {
    const startAt = new Date(requiredString(body.startAt, "startAt", 50));
    if (Number.isNaN(startAt.getTime())) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "startAt must be a valid date",
      );
    }
    input.startAt = startAt;
  }

  if (Object.hasOwn(body, "endAt")) {
    const endAt = new Date(requiredString(body.endAt, "endAt", 50));
    if (Number.isNaN(endAt.getTime())) {
      throw new AppError(400, "VALIDATION_ERROR", "endAt must be a valid date");
    }
    input.endAt = endAt;
  }

  if (Object.hasOwn(body, "budgetPerPerson")) {
    const budgetPerPersonValue = body.budgetPerPerson;
    const budgetPerPerson =
      budgetPerPersonValue === undefined ||
      budgetPerPersonValue === null ||
      budgetPerPersonValue === ""
        ? null
        : typeof budgetPerPersonValue === "number" ||
            (typeof budgetPerPersonValue === "string" &&
              budgetPerPersonValue.trim() !== "")
          ? Number(budgetPerPersonValue)
          : Number.NaN;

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
    input.budgetPerPerson = budgetPerPerson;
  }

  if (Object.hasOwn(body, "capacity")) {
    input.capacity = positiveIntegerFrom(body.capacity, "capacity");
  }

  if (Object.hasOwn(body, "audienceGender")) {
    if (
      typeof body.audienceGender !== "string" ||
      !["all", "female", "male"].includes(body.audienceGender)
    ) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "audienceGender must be all, female or male",
      );
    }
    input.audienceGender = body.audienceGender;
  }

  if (Object.hasOwn(body, "minAcademicYear")) {
    input.minAcademicYear =
      body.minAcademicYear === null || body.minAcademicYear === ""
        ? null
        : academicYearFrom(body.minAcademicYear);
  }

  if (Object.hasOwn(body, "maxAcademicYear")) {
    input.maxAcademicYear =
      body.maxAcademicYear === null || body.maxAcademicYear === ""
        ? null
        : academicYearFrom(body.maxAcademicYear);
  }

  return input;
}
