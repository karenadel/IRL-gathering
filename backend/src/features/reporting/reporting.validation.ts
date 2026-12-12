import { AppError } from "../../shared/errors";

export type SortOrder = "asc" | "desc";
export type ParticipationReportQuery = {
  from?: Date;
  to?: Date;
  joinStatus: "all" | "pending" | "accepted" | "rejected";
  attendanceStatus: "all" | "not_recorded" | "attended" | "no_show";
  groupBy: "none" | "outing";
  sortBy: "date" | "student";
  order: SortOrder;
  page: number;
  limit: number;
};

export type OutingActivityReportQuery = {
  from?: Date;
  to?: Date;
  interestId?: number;
  status: "all" | "open" | "completed" | "cancelled";
  groupBy: "none" | "interest";
  sortBy: "date" | "attendance";
  order: SortOrder;
  page: number;
  limit: number;
};

function oneOf<T extends string>(
  value: unknown,
  field: string,
  allowed: readonly T[],
  fallback: T,
): T {
  const resolved = value ?? fallback;
  if (typeof resolved !== "string" || !allowed.includes(resolved as T)) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      `${field} must be one of: ${allowed.join(", ")}`,
    );
  }
  return resolved as T;
}

function positiveInteger(
  value: unknown,
  field: string,
  fallback?: number,
): number | undefined {
  if (value === undefined && fallback !== undefined) return fallback;
  if (value === undefined) return undefined;
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      `${field} must be a positive integer`,
    );
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      `${field} must be a positive integer`,
    );
  }
  return parsed;
}

function reportDate(value: unknown, field: "from" | "to"): Date | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string") {
    throw new AppError(400, "VALIDATION_ERROR", `${field} must be a valid date`);
  }
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const date = new Date(
    dateOnly
      ? `${value}T${field === "from" ? "00:00:00.000" : "23:59:59.999"}Z`
      : value,
  );
  if (Number.isNaN(date.getTime())) {
    throw new AppError(400, "VALIDATION_ERROR", `${field} must be a valid date`);
  }
  return date;
}

function pagination(query: Record<string, unknown>) {
  const page = positiveInteger(query.page, "page", 1) as number;
  const limit = positiveInteger(query.limit, "limit", 25) as number;
  if (limit > 100) {
    throw new AppError(400, "VALIDATION_ERROR", "limit cannot exceed 100");
  }
  if ((page - 1) * limit > 2_147_483_647) {
    throw new AppError(400, "VALIDATION_ERROR", "page is too large");
  }
  return { page, limit };
}

function dateRange(query: Record<string, unknown>) {
  const from = reportDate(query.from, "from");
  const to = reportDate(query.to, "to");
  if (from && to && from > to) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "from cannot be later than to",
    );
  }
  return { from, to };
}

export function participationReportQueryFrom(
  query: Record<string, unknown>,
): ParticipationReportQuery {
  return {
    ...dateRange(query),
    joinStatus: oneOf(
      query.joinStatus,
      "joinStatus",
      ["all", "pending", "accepted", "rejected"] as const,
      "all",
    ),
    attendanceStatus: oneOf(
      query.attendanceStatus,
      "attendanceStatus",
      ["all", "not_recorded", "attended", "no_show"] as const,
      "all",
    ),
    groupBy: oneOf(
      query.groupBy,
      "groupBy",
      ["none", "outing"] as const,
      "outing",
    ),
    sortBy: oneOf(
      query.sortBy,
      "sortBy",
      ["date", "student"] as const,
      "date",
    ),
    order: oneOf(
      query.order,
      "order",
      ["asc", "desc"] as const,
      "desc",
    ),
    ...pagination(query),
  };
}

export function outingActivityReportQueryFrom(
  query: Record<string, unknown>,
): OutingActivityReportQuery {
  return {
    ...dateRange(query),
    interestId: positiveInteger(query.interestId, "interestId"),
    status: oneOf(
      query.status,
      "status",
      ["all", "open", "completed", "cancelled"] as const,
      "all",
    ),
    groupBy: oneOf(
      query.groupBy,
      "groupBy",
      ["none", "interest"] as const,
      "interest",
    ),
    sortBy: oneOf(
      query.sortBy,
      "sortBy",
      ["date", "attendance"] as const,
      "date",
    ),
    order: oneOf(
      query.order,
      "order",
      ["asc", "desc"] as const,
      "desc",
    ),
    ...pagination(query),
  };
}
