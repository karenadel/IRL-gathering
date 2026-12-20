import { useEffect, useState, type ReactNode } from "react";
import { Check, Copy, Mail } from "lucide-react";

import { getInitials } from "../../../shared/utils/initials";
import type { ReportSeverity } from "../../reports/api/reports.api";
import type { DirectoryRole } from "../types/admin.types";
import { ROLE_LABELS } from "../config/adminPresentation";

import "./admin-ui.css";

const AVATAR_TONES = [
  "berry",
  "plum",
  "lavender",
  "pink",
  "cream",
] as const;

function toneFor(value: string): (typeof AVATAR_TONES)[number] {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}

interface AvatarProps {
  name: string;
  src?: string | null;
  size?: "sm" | "md" | "lg";
  rounded?: boolean;
  className?: string;
}

export function Avatar({
  name,
  src,
  size = "md",
  rounded = false,
  className,
}: AvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const label = name.trim() || "?";

  return (
    <span
      className={[
        "ws-avatar",
        `ws-avatar--${size}`,
        `ws-avatar--${toneFor(label)}`,
        rounded ? "ws-avatar--rounded" : "",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
      aria-hidden="true"
    >
      {src && failedSrc !== src ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          onError={() => setFailedSrc(src)}
        />
      ) : (
        getInitials(label, "?")
      )}
    </span>
  );
}

interface IdentityCellProps {
  icon?: ReactNode;
  name: string;
  secondary?: ReactNode;
  src?: string | null;
  size?: "sm" | "md";
  onNameClick?: () => void;
}

export function IdentityCell({
  icon,
  name,
  secondary,
  src,
  size = "md",
  onNameClick,
}: IdentityCellProps) {
  return (
    <span className="ws-identity">
      {icon ? <span className="ws-avatar ws-avatar--cream ws-identity__icon" aria-hidden="true">{icon}</span> : <Avatar name={name} src={src} size={size} />}
      <span className="ws-identity__copy">
        {onNameClick ? (
          <button
            type="button"
            className="admin-table__primary ws-identity__name-button"
            title={name}
            onClick={onNameClick}
            aria-haspopup="dialog"
          >
            {name}
          </button>
        ) : (
          <span className="admin-table__primary" title={name}>
            {name}
          </span>
        )}
        {secondary && (
          <span className="admin-table__secondary">{secondary}</span>
        )}
      </span>
    </span>
  );
}

interface EmailCellProps {
  email: string;
}

export function EmailCell({ email }: EmailCellProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timeout = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(timeout);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <span className="ws-email">
      <Mail size={14} aria-hidden="true" className="ws-email__icon" />
      <span className="ws-email__text" title={email}>
        {email}
      </span>
      <button
        type="button"
        className="ws-copy-button"
        onClick={() => void copy()}
        aria-label={copied ? "Email copied" : `Copy email ${email}`}
        title={copied ? "Copied" : "Copy email"}
      >
        {copied ? (
          <Check size={13} aria-hidden="true" />
        ) : (
          <Copy size={13} aria-hidden="true" />
        )}
      </button>
    </span>
  );
}

export function RoleBadge({ role }: { role: DirectoryRole }) {
  return (
    <span className={`ws-role-badge ws-role-badge--${role}`}>
      {ROLE_LABELS[role]}
    </span>
  );
}

const SEVERITY_LABELS: Record<ReportSeverity, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
};

export function SeverityBadge({ severity }: { severity: ReportSeverity }) {
  return (
    <span className={`ws-severity ws-severity--${severity}`}>
      <span className="ws-severity__dot" aria-hidden="true" />
      {SEVERITY_LABELS[severity]}
    </span>
  );
}
