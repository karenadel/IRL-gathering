import { useEffect, useState } from "react";
import {
  Check,
  Copy,
  Link2,
  Link2Off,
  MessageCircle,
  RefreshCw,
} from "lucide-react";

import "../../keepsakes/styles/keepsakes.css";

interface ContactConsentClaspProps {
  title?: string;
  myLabel?: string;
  otherLabel: string;
  myConsent: boolean;
  otherConsent: boolean;
  contact: string | null;
  disabled?: boolean;
  disabledReason?: string;
  busy?: boolean;
  error?: string;
  onSetConsent: (consent: boolean) => Promise<void> | void;
  onRefresh?: () => Promise<void> | void;
}

function whatsappHrefFrom(rawContact: string | null): string | null {
  if (!rawContact) return null;
  const trimmed = rawContact.trim();
  // Do not turn handles, emails, or text notes into WhatsApp phone links.
  if (trimmed.includes("@") || /[a-zA-Z]{2,}/.test(trimmed)) {
    return null;
  }
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 15) {
    return null;
  }
  // Convert standard Egyptian 01xxxxxxxxx local numbers cleanly to 20xxxxxxxxxx.
  const normalized =
    digits.startsWith("0") && digits.length === 11
      ? `20${digits.slice(1)}`
      : digits;
  return `https://wa.me/${normalized}`;
}

function ContactConsentClasp({
  title = "Mutual contact exchange",
  myLabel = "You",
  otherLabel,
  myConsent,
  otherConsent,
  contact,
  disabled = false,
  disabledReason,
  busy = false,
  error,
  onSetConsent,
  onRefresh,
}: ContactConsentClaspProps) {
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const [copied, setCopied] = useState(false);
  const [revokedByMe, setRevokedByMe] = useState(false);
  const [otherWasConsented, setOtherWasConsented] = useState(otherConsent);

  useEffect(() => {
    if (otherConsent) {
      setOtherWasConsented(true);
    }
  }, [otherConsent]);

  const otherRevoked = !otherConsent && otherWasConsented;
  const mutual = myConsent && otherConsent;
  const hasReturnedContact = Boolean(mutual && contact && contact.trim());
  const waHref = hasReturnedContact ? whatsappHrefFrom(contact) : null;

  const handleGrant = async () => {
    if (busy || disabled) return;
    setRevokedByMe(false);
    setConfirmRevoke(false);
    await onSetConsent(true);
  };

  const handleConfirmRevoke = async () => {
    if (busy || disabled) return;
    setConfirmRevoke(false);
    setRevokedByMe(true);
    await onSetConsent(false);
  };

  const handleCopy = async () => {
    if (!contact) return;
    try {
      await navigator.clipboard.writeText(contact);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable outside secure origins.
    }
  };

  let statusMessage =
    "Neither side has agreed to share contact details yet. Both consents are required.";
  if (disabled && disabledReason) {
    statusMessage = disabledReason;
  } else if (hasReturnedContact) {
    statusMessage = `You and ${otherLabel} both consented. Contact details are now unlocked below.`;
  } else if (mutual && !hasReturnedContact) {
    statusMessage = `The clasp is closed, though ${otherLabel} has not added a contact value on their profile yet.`;
  } else if (myConsent && !otherConsent) {
    statusMessage = otherRevoked
      ? `${otherLabel} stopped sharing their contact. Contact details remain hidden.`
      : `You agreed to share. Waiting for ${otherLabel} to agree.`;
  } else if (!myConsent && otherConsent) {
    statusMessage = revokedByMe
      ? `You stopped sharing your contact. ${otherLabel}'s consent stays paused until you agree.`
      : `${otherLabel} already agreed to share their contact. Agree on your side to unlock both.`;
  } else if (revokedByMe) {
    statusMessage = "You stopped sharing your contact details.";
  } else if (otherRevoked) {
    statusMessage = `${otherLabel} stopped sharing their contact details.`;
  }

  return (
    <div
      className={`ks-clasp-card ${mutual ? "is-mutual" : ""}`}
      aria-label={title}
    >
      <div className="ks-clasp-stage">
        <div
          className={`ks-clasp-token ks-clasp-token--left ${
            myConsent ? "is-consented" : ""
          } ${!myConsent && otherConsent ? "is-waiting" : ""}`}
        >
          <span className="ks-clasp-dot" aria-hidden="true">
            {myConsent ? <Check size={13} /> : "Y"}
          </span>
          <div className="ks-clasp-token__text">
            <span className="ks-clasp-token__name">{myLabel}</span>
            <span className="ks-clasp-token__state">
              {myConsent
                ? "Consented"
                : revokedByMe
                  ? "Stopped sharing"
                  : "Not shared"}
            </span>
          </div>
        </div>

        <div className="ks-clasp-bridge" aria-hidden="true">
          <span className="ks-clasp-thread" />
          <span className="ks-clasp-center">
            {mutual ? <Link2 size={16} /> : <Link2Off size={15} />}
          </span>
          <span className="ks-clasp-thread" />
        </div>

        <div
          className={`ks-clasp-token ks-clasp-token--right ${
            otherConsent ? "is-consented" : ""
          } ${myConsent && !otherConsent ? "is-waiting" : ""}`}
        >
          <div className="ks-clasp-token__text">
            <span className="ks-clasp-token__name">{otherLabel}</span>
            <span className="ks-clasp-token__state">
              {otherConsent
                ? "Consented"
                : otherRevoked
                  ? "Stopped sharing"
                  : myConsent
                    ? "Waiting…"
                    : "Not shared"}
            </span>
          </div>
          <span className="ks-clasp-dot" aria-hidden="true">
            {otherConsent ? <Check size={13} /> : otherLabel.slice(0, 1).toUpperCase()}
          </span>
        </div>
      </div>

      <div className="ks-clasp-status-row">
        <p className="ks-clasp-note">{statusMessage}</p>

        {!disabled && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            {!myConsent ? (
              <button
                type="button"
                className="ks-btn ks-btn--primary ks-btn--compact ks-clasp-btn"
                onClick={handleGrant}
                disabled={busy}
              >
                {busy ? "Updating…" : "Share my contact"}
              </button>
            ) : confirmRevoke ? (
              <span className="ks-inline-confirm">
                <span>Hide contact?</span>
                <button
                  type="button"
                  className="ks-inline-confirm__yes"
                  onClick={handleConfirmRevoke}
                  disabled={busy}
                >
                  {busy ? "Stopping…" : "Stop sharing"}
                </button>
                <button
                  type="button"
                  className="ks-inline-confirm__no"
                  onClick={() => setConfirmRevoke(false)}
                  disabled={busy}
                >
                  Keep
                </button>
              </span>
            ) : (
              <button
                type="button"
                className="ks-btn ks-btn--quiet-danger"
                onClick={() => setConfirmRevoke(true)}
                disabled={busy}
              >
                Stop sharing
              </button>
            )}

            {mutual && !hasReturnedContact && onRefresh && (
              <button
                type="button"
                className="ks-btn ks-btn--secondary ks-btn--compact"
                onClick={() => void onRefresh()}
                disabled={busy}
              >
                <RefreshCw size={13} aria-hidden="true" />
                Refresh
              </button>
            )}
          </div>
        )}
      </div>

      {hasReturnedContact && contact && (
        <div className="ks-contact-ticket" role="status">
          <div className="ks-contact-value">
            <span>{otherLabel}&apos;s contact</span>
            <strong>{contact}</strong>
          </div>

          <div className="ks-contact-actions">
            <button
              type="button"
              className="ks-btn ks-btn--ghost-light ks-btn--compact"
              onClick={handleCopy}
            >
              {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
              {copied ? "Copied" : "Copy"}
            </button>

            {waHref && (
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="ks-btn ks-btn--rose ks-btn--compact"
              >
                <MessageCircle size={14} aria-hidden="true" />
                Open in WhatsApp
              </a>
            )}
          </div>
        </div>
      )}

      {error && (
        <div className="ks-alert" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}

export default ContactConsentClasp;
