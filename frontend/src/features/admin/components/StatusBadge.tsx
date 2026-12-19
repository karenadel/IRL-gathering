import type { ReactNode } from "react";

import type {
  AccountState,
  ModeratorApprovalStatus,
} from "../../auth/types/auth.types";
import {
  ACCOUNT_STATE_LABELS,
  ACCOUNT_STATE_TONES,
  APPROVAL_LABELS,
  APPROVAL_TONES,
  SANCTION_TYPE_LABELS,
  SANCTION_TYPE_TONES,
  type BadgeTone,
} from "../config/adminPresentation";
import type { AccountSanctionType } from "../types/admin.types";

import "./admin-ui.css";

interface StatusBadgeProps {
  tone: BadgeTone;
  children: ReactNode;
  title?: string;
}

export function StatusBadge({ tone, children, title }: StatusBadgeProps) {
  return (
    <span className={`admin-badge admin-badge--${tone}`} title={title}>
      {children}
    </span>
  );
}

export function AccountStateBadge({ state }: { state: AccountState }) {
  return (
    <StatusBadge tone={ACCOUNT_STATE_TONES[state]}>
      {ACCOUNT_STATE_LABELS[state]}
    </StatusBadge>
  );
}

export function ApprovalBadge({
  status,
}: {
  status: ModeratorApprovalStatus;
}) {
  return (
    <StatusBadge tone={APPROVAL_TONES[status]}>
      {APPROVAL_LABELS[status]}
    </StatusBadge>
  );
}

export function SanctionTypeBadge({
  type,
}: {
  type: AccountSanctionType;
}) {
  return (
    <StatusBadge tone={SANCTION_TYPE_TONES[type]}>
      {SANCTION_TYPE_LABELS[type]}
    </StatusBadge>
  );
}

const stateTones: Record<string, BadgeTone> = {
  active: "success", completed: "success", accepted: "success", resolved: "success",
  paused: "warning", pending: "warning", scheduled: "warning",
  rejected: "danger", cancelled: "danger", removed: "danger",
};

export function TableStateBadge({ value }: { value: string }) {
  return (
    <StatusBadge tone={stateTones[value] ?? "neutral"}>
      {value.charAt(0).toUpperCase() + value.slice(1).replaceAll("_", " ")}
    </StatusBadge>
  );
}
