import { useEffect, useMemo, useState } from "react";

import type { AccountSanction } from "../types/admin.types";
import {
  SANCTION_TYPE_LABELS,
} from "../config/adminPresentation";
import { formatAdminDate } from "../utils/formatAdminDate";
import DataTable, { type DataTableColumn } from "./DataTable";
import Notice from "./Notice";
import { SanctionTypeBadge, StatusBadge } from "./StatusBadge";

import "./admin-workflows.css";

type SanctionStateFilter = "all" | "active" | "revoked" | "expired";
type SanctionTypeFilter = "all" | "warning" | "suspension" | "ban";

interface SanctionsHistoryPanelProps {
  sanctions: AccountSanction[];
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  currentUserId?: string;
  previewLabel?: string;
}

function actorLabel(userId: string, currentUserId?: string): string {
  return userId === currentUserId ? "You" : `#${userId}`;
}

function SanctionStateBadge({
  sanction,
  now,
}: {
  sanction: AccountSanction;
  now: number;
}) {
  if (sanction.revokedAt) {
    return (
      <StatusBadge
        tone="neutral"
        title={`Revoked ${formatAdminDate(sanction.revokedAt)}`}
      >
        Revoked
      </StatusBadge>
    );
  }

  if (
    sanction.expiresAt &&
    new Date(sanction.expiresAt).getTime() <= now
  ) {
    return (
      <StatusBadge
        tone="neutral"
        title={`Expired ${formatAdminDate(sanction.expiresAt)}`}
      >
        Expired
      </StatusBadge>
    );
  }

  return <StatusBadge tone="warning">Active</StatusBadge>;
}

function SanctionsHistoryPanel({
  sanctions,
  isLoading,
  error,
  onRetry,
  currentUserId,
  previewLabel = "Live sanctions feed",
}: SanctionsHistoryPanelProps) {
  const [type, setType] = useState<SanctionTypeFilter>("all");
  const [state, setState] = useState<SanctionStateFilter>("all");
  const [search, setSearch] = useState("");
  const [mineOnly, setMineOnly] = useState(false);
  const [now, setNow] = useState(0);

  useEffect(() => {
    queueMicrotask(() => {
      setNow(Date.now());
    });
  }, [sanctions]);

  const decorated = useMemo(
    () =>
      sanctions.map((sanction) => {
        const isRevoked = sanction.revokedAt !== null;
        const isExpired =
          !isRevoked &&
          now > 0 &&
          sanction.expiresAt !== null &&
          new Date(sanction.expiresAt).getTime() <= now;

        return {
          sanction,
          isRevoked,
          isExpired,
          isActive: !isRevoked && !isExpired,
        };
      }),
    [sanctions, now]
  );

  const totals = useMemo(() => {
    let active = 0;
    let revoked = 0;
    let expired = 0;
    let warnings = 0;
    let suspensions = 0;
    let bans = 0;

    for (const item of decorated) {
      if (item.isRevoked) revoked += 1;
      else if (item.isExpired) expired += 1;
      else active += 1;

      if (item.sanction.type === "warning") warnings += 1;
      if (item.sanction.type === "suspension") suspensions += 1;
      if (item.sanction.type === "ban") bans += 1;
    }

    return {
      total: decorated.length,
      active,
      revoked,
      expired,
      warnings,
      suspensions,
      bans,
    };
  }, [decorated]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();

    return decorated.filter((item) => {
      const { sanction } = item;

      if (mineOnly && sanction.issuedByUserId !== currentUserId) return false;

      if (type !== "all" && sanction.type !== type) return false;

      if (state === "active" && !item.isActive) return false;
      if (state === "revoked" && !item.isRevoked) return false;
      if (state === "expired" && !item.isExpired) return false;

      if (!query) return true;

      return [
        sanction.reason,
        sanction.receivedByUserId,
        sanction.issuedByUserId,
        sanction.revokedByUserId ?? "",
        sanction.reportId ?? "",
        SANCTION_TYPE_LABELS[sanction.type],
      ]
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [decorated, mineOnly, currentUserId, type, state, search]);

  const columns: DataTableColumn<(typeof decorated)[number]>[] = [
    {
      key: "target",
      header: "Account",
      render: (item) => (
        <span className="admin-table__primary">
          #{item.sanction.receivedByUserId}
        </span>
      ),
    },
    {
      key: "type",
      header: "Sanction",
      render: (item) => <SanctionTypeBadge type={item.sanction.type} />,
    },
    {
      key: "reason",
      header: "Reason",
      render: (item) => (
        <span
          className="admin-table__secondary admin-table__reason"
          title={item.sanction.reason}
        >
          {item.sanction.reason}
        </span>
      ),
    },
    {
      key: "issuer",
      header: "Issued by",
      render: (item) => (
        <span className="admin-table__secondary">
          {actorLabel(item.sanction.issuedByUserId, currentUserId)}
        </span>
      ),
    },
    {
      key: "issuedAt",
      header: "Issued",
      render: (item) => (
        <span className="admin-table__secondary">
          {formatAdminDate(item.sanction.issuedAt)}
        </span>
      ),
    },
    {
      key: "state",
      header: "State",
      render: (item) => (
        <SanctionStateBadge sanction={item.sanction} now={now} />
      ),
    },
    {
      key: "report",
      header: "Report",
      render: (item) => (
        <span className="admin-table__secondary">
          {item.sanction.reportId ? `#${item.sanction.reportId}` : "—"}
        </span>
      ),
    },
  ];

  const isFiltered =
    type !== "all" ||
    state !== "all" ||
    search.trim().length > 0 ||
    mineOnly;

  return (
    <div>
      <div className="admin-workflow-ribbon">
        <span className="admin-workflow-ribbon__step">
          <span className="admin-workflow-ribbon__dot">1</span>
          Account review
        </span>
        <span className="admin-workflow-ribbon__arrow" aria-hidden="true">
          →
        </span>
        <span className="admin-workflow-ribbon__step">
          <span className="admin-workflow-ribbon__dot">2</span>
          Sanction issued
        </span>
        <span className="admin-workflow-ribbon__arrow" aria-hidden="true">
          →
        </span>
        <span className="admin-workflow-ribbon__step">
          <span className="admin-workflow-ribbon__dot">3</span>
          History keeps the audit trail
        </span>
        <span className="admin-workflow-ribbon__badge admin-preview-badge">
          {previewLabel}
        </span>
      </div>

      <div
        className="admin-history-stats"
        aria-label="Sanction history totals"
      >
        <div className="admin-history-chip admin-history-chip--lavender">
          <strong className="admin-history-chip__value">
            {isLoading ? "—" : totals.total}
          </strong>
          <span className="admin-history-chip__label">Total</span>
        </div>
        <div className="admin-history-chip admin-history-chip--warning">
          <strong className="admin-history-chip__value">
            {isLoading ? "—" : totals.active}
          </strong>
          <span className="admin-history-chip__label">Active</span>
        </div>
        <div className="admin-history-chip">
          <strong className="admin-history-chip__value">
            {isLoading ? "—" : totals.revoked}
          </strong>
          <span className="admin-history-chip__label">Revoked</span>
        </div>
        <div className="admin-history-chip admin-history-chip--cream">
          <strong className="admin-history-chip__value">
            {isLoading ? "—" : totals.warnings}
          </strong>
          <span className="admin-history-chip__label">Warnings</span>
        </div>
        <div className="admin-history-chip admin-history-chip--pink">
          <strong className="admin-history-chip__value">
            {isLoading ? "—" : totals.suspensions}
          </strong>
          <span className="admin-history-chip__label">Suspensions</span>
        </div>
        <div className="admin-history-chip admin-history-chip--danger">
          <strong className="admin-history-chip__value">
            {isLoading ? "—" : totals.bans}
          </strong>
          <span className="admin-history-chip__label">Bans</span>
        </div>
      </div>

      {error && (
        <Notice tone="error" title="Couldn't load sanction history">
          {error}{" "}
          <button
            type="button"
            className="admin-link-button"
            onClick={onRetry}
          >
            Try again
          </button>
        </Notice>
      )}

      <div className="admin-toolbar admin-history-filters">
        <label className="admin-field">
          <span>Search history</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Reason, account or report ID"
            maxLength={150}
            autoComplete="off"
          />
        </label>

        <label className="admin-field">
          <span>Sanction type</span>
          <select
            value={type}
            onChange={(event) =>
              setType(event.target.value as SanctionTypeFilter)
            }
          >
            <option value="all">All types</option>
            <option value="warning">Warning</option>
            <option value="suspension">Suspension</option>
            <option value="ban">Ban</option>
          </select>
        </label>

        <label className="admin-field">
          <span>State</span>
          <select
            value={state}
            onChange={(event) =>
              setState(event.target.value as SanctionStateFilter)
            }
          >
            <option value="all">All states</option>
            <option value="active">Active</option>
            <option value="expired">Expired</option>
            <option value="revoked">Revoked</option>
          </select>
        </label>

        {currentUserId && (
          <label className="admin-field admin-field--check">
            <input
              type="checkbox"
              checked={mineOnly}
              onChange={(event) => setMineOnly(event.target.checked)}
            />
            Only my actions
          </label>
        )}
      </div>

      <DataTable
        columns={columns}
        rows={filtered}
        getRowKey={(item) => item.sanction.id}
        isLoading={isLoading}
        caption="Sanction history"
        emptyTitle={
          error
            ? "Sanction history is unavailable"
            : isFiltered
              ? "No sanctions match these filters"
              : "No sanctions recorded yet"
        }
        emptyMessage={
          error
            ? "Use the retry action above to load the history again."
            : isFiltered
              ? "Try a different type, state, search term or action filter."
              : "Warnings, suspensions and bans will appear here as they are issued."
        }
        minWidth={1020}
      />

      <p className="admin-history-note">
        Target and issuer names are shown as account numbers until the sanctions
        response includes display names. The live feed is shared by moderators
        and administrators.
      </p>
    </div>
  );
}

export default SanctionsHistoryPanel;
