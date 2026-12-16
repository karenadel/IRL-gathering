import { AppError } from "../../shared/errors";

export const MODERATION_PAGE_SIZE = 20;

export function moderationId(raw: unknown, name: string): number {
  if (
    typeof raw !== "string" ||
    !/^[1-9]\d*$/.test(raw) ||
    !Number.isSafeInteger(Number(raw))
  ) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      `${name} must be a positive integer`,
    );
  }
  return Number(raw);
}

export function moderationPage(raw: unknown): number {
  if (raw === undefined) return 1;
  const page = moderationId(raw, "page");
  if ((page - 1) * MODERATION_PAGE_SIZE > 2_147_483_647) {
    throw new AppError(400, "VALIDATION_ERROR", "page is too large");
  }
  return page;
}

export function moderationSearch(raw: unknown): string {
  if (raw === undefined) return "";
  if (typeof raw !== "string" || raw.trim().length > 150) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "search must be at most 150 characters",
    );
  }
  return raw.trim();
}

export function moderationChoice<T extends string>(
  raw: unknown,
  name: string,
  values: readonly T[],
  fallback: T,
): T {
  const value = raw ?? fallback;
  if (typeof value !== "string" || !values.includes(value as T)) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      `${name} must be one of: ${values.join(", ")}`,
    );
  }
  return value as T;
}

export function moderationOptionalId(
  raw: unknown,
  name: string,
): number | undefined {
  return raw === undefined ? undefined : moderationId(raw, name);
}

export function moderationDate(
  raw: unknown,
  name: "from" | "to",
): Date | undefined {
  if (raw === undefined) return undefined;
  if (typeof raw !== "string") {
    throw new AppError(400, "VALIDATION_ERROR", `${name} must be a valid date`);
  }
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(raw);
  const value = new Date(
    dateOnly
      ? `${raw}T${name === "from" ? "00:00:00.000" : "23:59:59.999"}Z`
      : raw,
  );
  if (Number.isNaN(value.getTime())) {
    throw new AppError(400, "VALIDATION_ERROR", `${name} must be a valid date`);
  }
  return value;
}

export function rejectUnknownQuery(
  query: Record<string, unknown>,
  allowed: readonly string[],
): void {
  if (Object.keys(query).some((key) => !allowed.includes(key))) {
    throw new AppError(400, "VALIDATION_ERROR", "Unknown query parameter");
  }
}
