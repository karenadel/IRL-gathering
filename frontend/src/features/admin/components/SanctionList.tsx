import type { AccountSanction } from "../types/admin.types";
import { SANCTION_REVOKE_LABELS } from "../config/adminPresentation";
import { formatAdminDate } from "../utils/formatAdminDate";
import Notice from "./Notice";
import { SanctionTypeBadge, StatusBadge } from "./StatusBadge";

import "./admin-modal.css";

interface SanctionListProps {
  sanctions: AccountSanction[];
  isLoading: boolean;
  error: string | null;
  pendingRevokeId?: string | null;
  emptyMessage: string;
  onRetry: () => void;
  /** Omit for read-only lists, such as the moderator workspace. */
  onRevoke?: (sanction: AccountSanction) => void;
  /**
   * Timestamp captured when the sanction list was fetched. Expiry is evaluated
   * against it so rendering stays pure. Null means "not loaded yet".
   */
  now?: number | null;
}

function SanctionList({
  sanctions,
  isLoading,
  error,
  pendingRevokeId = null,
  emptyMessage,
  onRetry,
  onRevoke,
  now = null,
}: SanctionListProps) {
  if (isLoading) {
    return (
      <div className="admin-inline-loading" role="status">
        <span className="admin-spinner" aria-hidden="true" />
        Loading sanctions…
      </div>
    );
  }

  if (error) {
    return (
      <Notice tone="error" title="Couldn't load sanctions">
        {error}{" "}
        <button
          type="button"
          className="admin-link-button"
          onClick={onRetry}
        >
          Try again
        </button>
      </Notice>
    );
  }

  if (sanctions.length === 0) {
    return <p className="admin-muted">{emptyMessage}</p>;
  }

  return (
    <div className="admin-sanction-list">
      {sanctions.map((sanction) => {
        const isRevoked = sanction.revokedAt !== null;
        const isExpired =
          !isRevoked &&
          sanction.expiresAt !== null &&
          now !== null &&
          new Date(sanction.expiresAt).getTime() <= now;
        const isActive = !isRevoked && !isExpired;
        const isBusy = pendingRevokeId === sanction.id;

        return (
          <article
            key={sanction.id}
            className={`admin-sanction ${isActive ? "admin-sanction--active" : ""}`}
            aria-busy={isBusy}
          >
            <div className="admin-sanction__head">
              <div className="admin-badge-row">
                <SanctionTypeBadge type={sanction.type} />
                <StatusBadge
                  tone={isActive ? "warning" : "neutral"}
                  title={
                    isActive
                      ? "This sanction is currently in force."
                      : isExpired
                        ? "This sanction passed its expiry date."
                        : "This sanction was revoked."
                  }
                >
                  {isActive ? "Active" : isExpired ? "Expired" : "Revoked"}
                </StatusBadge>
              </div>

              {isActive && onRevoke && (
                <button
                  type="button"
                  className="admin-button admin-button--danger admin-button--small"
                  onClick={() => onRevoke(sanction)}
                  disabled={isBusy}
                >
                  {SANCTION_REVOKE_LABELS[sanction.type]}
                </button>
              )}
            </div>

            <p className="admin-sanction__reason">{sanction.reason}</p>

            <div className="admin-sanction__meta">
              <span>Issued {formatAdminDate(sanction.issuedAt)}</span>
              <span>
                {sanction.expiresAt
                  ? isExpired
                    ? `Expired ${formatAdminDate(sanction.expiresAt)}`
                    : `Expires ${formatAdminDate(sanction.expiresAt)}`
                  : "No expiry"}
              </span>
              {sanction.revokedAt && (
                <span>Revoked {formatAdminDate(sanction.revokedAt)}</span>
              )}
              {sanction.reportId && (
                <span>Report #{sanction.reportId}</span>
              )}
              <span>Issued by #{sanction.issuedByUserId}</span>
              {sanction.revokedByUserId && (
                <span>Revoked by #{sanction.revokedByUserId}</span>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}

export default SanctionList;
