import type {
  AccountState,
  ModeratorApprovalStatus,
} from "../../auth/types/auth.types";
import type {
  AccountSanctionType,
  DirectoryRole,
} from "../types/admin.types";

export type BadgeTone =
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "neutral";

export const ROLE_LABELS: Record<DirectoryRole, string> = {
  student: "Student",
  organizer: "Organizer",
  moderator: "Moderator",
};

export const ACCOUNT_STATE_LABELS: Record<AccountState, string> = {
  active: "Active",
  suspended: "Suspended",
  banned: "Banned",
  deactivated: "Deactivated",
};

export const ACCOUNT_STATE_TONES: Record<AccountState, BadgeTone> = {
  active: "success",
  suspended: "warning",
  banned: "danger",
  deactivated: "neutral",
};

export const APPROVAL_LABELS: Record<ModeratorApprovalStatus, string> = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
};

export const APPROVAL_TONES: Record<ModeratorApprovalStatus, BadgeTone> = {
  pending: "warning",
  approved: "success",
  rejected: "danger",
};

export const SANCTION_TYPE_LABELS: Record<AccountSanctionType, string> = {
  warning: "Warning",
  suspension: "Suspension",
  ban: "Ban",
};

export const SANCTION_TYPE_TONES: Record<AccountSanctionType, BadgeTone> = {
  warning: "warning",
  suspension: "warning",
  ban: "danger",
};

export const SANCTION_REVOKE_LABELS: Record<AccountSanctionType, string> = {
  warning: "Revoke warning",
  suspension: "Revoke suspension",
  ban: "Remove ban",
};
