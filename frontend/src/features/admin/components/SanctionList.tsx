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
}

function SanctionList({
  sanctions,
  isLoading,
  error,
  pendingRevokeId = null,
  emptyMessage,
  onRetry,
  onRevoke,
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
        const isActive = sanction.revokedAt === null;
        const isBusy = pendingRevokeId === sanction.id;

        return (
          <article
            key={sanction.id}
            className="admin-sanction"
            aria-busy={isBusy}
          >
            <div className="admin-sanction__head">
              <div className="admin-badge-row">
                <SanctionTypeBadge type={sanction.type} />
                <StatusBadge tone={isActive ? "warning" : "neutral"}>
                  {isActive ? "Active" : "Revoked"}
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
              {sanction.expiresAt && (
                <span>Expires {formatAdminDate(sanction.expiresAt)}</span>
              )}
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
