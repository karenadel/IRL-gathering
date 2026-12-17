import { AppError } from "../../shared/errors";

export type RideStatus = "open" | "closed" | "cancelled";
export type RequestStatus = "pending" | "accepted" | "rejected" | "cancelled";
export type MyCarpoolsTab = "all" | "offered" | "joined";

export type CreateRideInput = {
  departureAt: Date;
  departureArea: string;
  seatCapacity: number;
};

export type UpdateRideInput = Partial<CreateRideInput>;

function positiveIntegerFrom(value: unknown, field: string): number {
  if (
    (typeof value !== "number" && typeof value !== "string") ||
    (typeof value === "string" && !/^[1-9][0-9]*$/.test(value))
  ) {
    throw new AppError(400, "VALIDATION_ERROR", `${field} must be a positive integer`);
  }
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number <= 0) {
    throw new AppError(400, "VALIDATION_ERROR", `${field} must be a positive integer`);
  }
  return number;
}

function requiredArea(value: unknown): string {
  if (typeof value !== "string") {
    throw new AppError(400, "VALIDATION_ERROR", "departureArea is required");
  }
  const area = value.trim();
  if (area.length === 0 || area.length > 150) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "departureArea must contain 1 to 150 characters",
    );
  }
  return area;
}

function requiredDate(value: unknown): Date {
  if (typeof value !== "string") {
    throw new AppError(400, "VALIDATION_ERROR", "departureAt is required");
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new AppError(400, "VALIDATION_ERROR", "departureAt must be a valid date");
  }
  return date;
}

export function outingIdFrom(value: unknown): number {
  return positiveIntegerFrom(value, "outingId");
}

export function rideIdFrom(value: unknown): number {
  return positiveIntegerFrom(value, "rideId");
}

export function studentIdFrom(value: unknown): number {
  return positiveIntegerFrom(value, "studentId");
}

export function createRideInputFrom(value: unknown): CreateRideInput {
  const body = value as Record<string, unknown> | undefined;
  return {
    departureAt: requiredDate(body?.departureAt),
    departureArea: requiredArea(body?.departureArea),
    seatCapacity: positiveIntegerFrom(body?.seatCapacity, "seatCapacity"),
  };
}

export function updateRideInputFrom(value: unknown): UpdateRideInput {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new AppError(400, "VALIDATION_ERROR", "Request body must be an object");
  }
  const body = value as Record<string, unknown>;
  const allowed = new Set(["departureAt", "departureArea", "seatCapacity"]);
  const fields = Object.keys(body);
  if (fields.length === 0 || fields.some((field) => !allowed.has(field))) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Provide only departureAt, departureArea or seatCapacity",
    );
  }

  return {
    ...(Object.hasOwn(body, "departureAt")
      ? { departureAt: requiredDate(body.departureAt) }
      : {}),
    ...(Object.hasOwn(body, "departureArea")
      ? { departureArea: requiredArea(body.departureArea) }
      : {}),
    ...(Object.hasOwn(body, "seatCapacity")
      ? { seatCapacity: positiveIntegerFrom(body.seatCapacity, "seatCapacity") }
      : {}),
  };
}

function pageFrom(value: unknown): number {
  return value === undefined ? 1 : positiveIntegerFrom(value, "page");
}

export function myCarpoolsQueryFrom(query: Record<string, unknown>) {
  const tab = query.tab ?? "all";
  if (tab !== "all" && tab !== "offered" && tab !== "joined") {
    throw new AppError(400, "VALIDATION_ERROR", "tab must be all, offered or joined");
  }
  return {
    tab: tab as "all" | "offered" | "joined",
    outingId: query.outingId === undefined ? undefined : outingIdFrom(query.outingId),
    page: pageFrom(query.page),
  };
}

export function rideListQueryFrom(query: Record<string, unknown>) {
  const status = query.status ?? "all";
  if (
    typeof status !== "string" ||
    !["all", "open", "closed", "cancelled"].includes(status)
  ) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "status must be all, open, closed or cancelled",
    );
  }
  return { status: status as RideStatus | "all", page: pageFrom(query.page) };
}

export function requestListQueryFrom(query: Record<string, unknown>) {
  const status = query.status ?? "all";
  if (
    typeof status !== "string" ||
    !["all", "pending", "accepted", "rejected", "cancelled"].includes(status)
  ) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "status must be all, pending, accepted, rejected or cancelled",
    );
  }
  return {
    status: status as RequestStatus | "all",
    page: pageFrom(query.page),
  };
}

export function consentFrom(value: unknown): boolean {
  if (typeof value !== "boolean") {
    throw new AppError(400, "VALIDATION_ERROR", "consent must be a boolean");
  }
  return value;
}

export function myCarpoolsQueryFrom(query: Record<string, unknown>) {
  const tab = query.tab ?? "all";
  if (typeof tab !== "string" || !["all", "offered", "joined"].includes(tab)) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "tab must be all, offered or joined",
    );
  }

  let outingId: number | undefined;
  if (query.outingId !== undefined && query.outingId !== "") {
    outingId = positiveIntegerFrom(query.outingId, "outingId");
  }

  return {
    tab: tab as MyCarpoolsTab,
    outingId,
    page: pageFrom(query.page),
  };
}
