import { AppError } from "../../shared/errors";
import { optionalString, requiredString } from "../auth/validation";

export const ANNOUNCEMENT_STATES = [
  "draft",
  "published",
  "closed",
  "withdrawn",
] as const;

export type AnnouncementPayload = {
  imageUrl: string | null;
  title: string;
  description: string;
  category: string;
  locationOrLink: string | null;
  registrationLink: string | null;
  offerDetails: string | null;
  promoCode: string | null;
  publishStartAt: Date;
  publishEndAt: Date;
};

const FIELD_NAMES = [
  "imageUrl",
  "title",
  "description",
  "category",
  "locationOrLink",
  "registrationLink",
  "offerDetails",
  "promoCode",
  "publishStartAt",
  "publishEndAt",
] as const;

export function announcementImageUrlFrom(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string" || !value.trim() || value.trim().length > 2048) {
    throw new AppError(400, "VALIDATION_ERROR", "imageUrl must be an HTTPS URL or null");
  }
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" || url.username || url.password) throw new Error();
  } catch {
    throw new AppError(400, "VALIDATION_ERROR", "imageUrl must be an HTTPS URL or null");
  }
  return value.trim();
}

function dateFrom(value: unknown, field: string): Date {
  const isoDateTime =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;
  if (typeof value !== "string" || !isoDateTime.test(value)) {
    throw new AppError(400, "VALIDATION_ERROR", `${field} must be an ISO date-time`);
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new AppError(400, "VALIDATION_ERROR", `${field} must be an ISO date-time`);
  }
  return date;
}

function rejectUnknownFields(input: Record<string, unknown>): void {
  const allowed = new Set<string>(FIELD_NAMES);
  if (Object.keys(input).some((field) => !allowed.has(field))) {
    throw new AppError(400, "VALIDATION_ERROR", "Request contains an unknown field");
  }
}

function ensureDateOrder(start: Date, end: Date): void {
  if (end.getTime() <= start.getTime()) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "publishEndAt must be after publishStartAt",
    );
  }
}

export function announcementCreatePayload(
  input: Record<string, unknown>,
): AnnouncementPayload {
  rejectUnknownFields(input);
  const publishStartAt = dateFrom(input.publishStartAt, "publishStartAt");
  const publishEndAt = dateFrom(input.publishEndAt, "publishEndAt");
  ensureDateOrder(publishStartAt, publishEndAt);

  return {
    imageUrl: announcementImageUrlFrom(input.imageUrl),
    title: requiredString(input.title, "title", 200),
    description: requiredString(input.description, "description", 10_000),
    category: requiredString(input.category, "category", 80),
    locationOrLink: optionalString(input.locationOrLink, "locationOrLink", 2000),
    registrationLink: optionalString(
      input.registrationLink,
      "registrationLink",
      2000,
    ),
    offerDetails: optionalString(input.offerDetails, "offerDetails", 10_000),
    promoCode: optionalString(input.promoCode, "promoCode", 100),
    publishStartAt,
    publishEndAt,
  };
}

export function announcementUpdatePayload(
  input: Record<string, unknown>,
  currentDates: { publishStartAt: Date; publishEndAt: Date },
): Partial<AnnouncementPayload> {
  rejectUnknownFields(input);
  if (Object.keys(input).length === 0) {
    throw new AppError(400, "VALIDATION_ERROR", "Provide at least one field to update");
  }

  const data: Partial<AnnouncementPayload> = {};
  if ("imageUrl" in input) data.imageUrl = announcementImageUrlFrom(input.imageUrl);
  if ("title" in input) data.title = requiredString(input.title, "title", 200);
  if ("description" in input) {
    data.description = requiredString(input.description, "description", 10_000);
  }
  if ("category" in input) {
    data.category = requiredString(input.category, "category", 80);
  }
  if ("locationOrLink" in input) {
    data.locationOrLink = optionalString(
      input.locationOrLink,
      "locationOrLink",
      2000,
    );
  }
  if ("registrationLink" in input) {
    data.registrationLink = optionalString(
      input.registrationLink,
      "registrationLink",
      2000,
    );
  }
  if ("offerDetails" in input) {
    data.offerDetails = optionalString(input.offerDetails, "offerDetails", 10_000);
  }
  if ("promoCode" in input) {
    data.promoCode = optionalString(input.promoCode, "promoCode", 100);
  }
  if ("publishStartAt" in input) {
    data.publishStartAt = dateFrom(input.publishStartAt, "publishStartAt");
  }
  if ("publishEndAt" in input) {
    data.publishEndAt = dateFrom(input.publishEndAt, "publishEndAt");
  }

  ensureDateOrder(
    data.publishStartAt ?? currentDates.publishStartAt,
    data.publishEndAt ?? currentDates.publishEndAt,
  );
  return data;
}

export function announcementIdFrom(value: unknown): number {
  if (typeof value !== "string" || !/^[1-9][0-9]*$/.test(value)) {
    throw new AppError(400, "VALIDATION_ERROR", "id must be a positive integer");
  }
  const id = Number(value);
  if (!Number.isSafeInteger(id)) {
    throw new AppError(400, "VALIDATION_ERROR", "id must be a positive integer");
  }
  return id;
}

export function announcementStateFrom(value: unknown): string | undefined {
  if (value === undefined) return undefined;
  if (
    typeof value !== "string" ||
    !(ANNOUNCEMENT_STATES as readonly string[]).includes(value)
  ) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      `state must be one of: ${ANNOUNCEMENT_STATES.join(", ")}`,
    );
  }
  return value;
}

function optionalQueryString(
  value: unknown,
  field: string,
  maxLength: number,
): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string") {
    throw new AppError(400, "VALIDATION_ERROR", `${field} must be a string`);
  }
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLength) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      `${field} must be between 1 and ${maxLength} characters`,
    );
  }
  return trimmed;
}

export function announcementBrowseFilters(query: Record<string, unknown>) {
  const search = optionalQueryString(query.search, "search", 200);
  const category = optionalQueryString(query.category, "category", 80);
  const organizationId =
    query.organizationId === undefined
      ? undefined
      : announcementIdFrom(query.organizationId);

  return { search, category, organizationId };
}

export function announcementBrowseOptions(query: Record<string, unknown>): {
  sort: "newest" | "most_saved";
  limit: number | undefined;
} {
  const sort = query.sort ?? "newest";
  if (sort !== "newest" && sort !== "most_saved") {
    throw new AppError(400, "VALIDATION_ERROR", "sort must be newest or most_saved");
  }
  let limit: number | undefined;
  if (query.limit !== undefined) {
    if (typeof query.limit !== "string" || !/^[1-9][0-9]*$/.test(query.limit)) {
      throw new AppError(400, "VALIDATION_ERROR", "limit must be an integer between 1 and 100");
    }
    limit = Number(query.limit);
    if (!Number.isSafeInteger(limit) || limit > 100) {
      throw new AppError(400, "VALIDATION_ERROR", "limit must be an integer between 1 and 100");
    }
  }
  return { sort, limit };
}
