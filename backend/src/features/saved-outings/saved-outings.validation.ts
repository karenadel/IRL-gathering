import { AppError } from "../../shared/errors";

export type ParticipatingQuery = {
  status: "all" | "pending" | "accepted";
  page: number;
};

export type SavedQuery = {
  scope: "upcoming" | "past" | "reminders";
  page: number;
};

export type HistoryQuery = { page: number };

function pageFrom(value: unknown): number {
  const page = value === undefined ? 1 : Number(value);
  if (!Number.isInteger(page) || page < 1) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "page must be a positive integer",
    );
  }
  return page;
}

export function participatingQueryFrom(
  query: Record<string, unknown>,
): ParticipatingQuery {
  const status = query.status ?? "all";
  if (
    typeof status !== "string" ||
    !["all", "pending", "accepted"].includes(status)
  ) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "status must be all, pending or accepted",
    );
  }
  return {
    status: status as ParticipatingQuery["status"],
    page: pageFrom(query.page),
  };
}

export function savedQueryFrom(query: Record<string, unknown>): SavedQuery {
  const scope = query.scope ?? "upcoming";
  if (
    typeof scope !== "string" ||
    !["upcoming", "past", "reminders"].includes(scope)
  ) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "scope must be upcoming, past or reminders",
    );
  }
  return {
    scope: scope as SavedQuery["scope"],
    page: pageFrom(query.page),
  };
}

export function historyQueryFrom(
  query: Record<string, unknown>,
): HistoryQuery {
  return { page: pageFrom(query.page) };
}

export function reminderInputFrom(value: unknown): { enabled: boolean } {
  if (
    typeof value !== "object" ||
    value === null ||
    Array.isArray(value) ||
    typeof (value as Record<string, unknown>).enabled !== "boolean"
  ) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "enabled must be a boolean",
    );
  }
  return { enabled: (value as { enabled: boolean }).enabled };
}
