import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Award, Bell, Car, CheckCheck, CheckCircle2, ChevronRight, Flag, Heart, Mail, MapPin, MessageCircle, UserCheck, UsersRound, Trophy, X, XCircle } from "lucide-react";
import { Skeleton } from "../../shared/components/Skeleton";
import { useNotifications } from "./notification-context";
import { useInvitations } from "../invitations/invitation-context";
import "./notifications.css";

export default function NotificationBell() {
  const openInvitations = useInvitations();
  const { items, unread, loading, error, refresh, markRead } = useNotifications();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") { setOpen(false); trigger.current?.focus(); } };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", escape); };
  }, [open]);
  return <div className="notification-center" ref={root}>
    <button className="notification-trigger" type="button" ref={trigger} aria-label={`Notifications${unread.size ? `, ${unread.size} unread` : ""}`} aria-expanded={open} aria-controls={id} onClick={() => { if (!open) refresh(); setOpen(value => !value); }}><Bell size={21}/>{unread.size > 0 && <span className="notification-count">{unread.size > 99 ? "99+" : unread.size}</span>}</button>
    {open && <section className="notification-popover" id={id} aria-label="Notifications">
      <header><div><span className="notification-kicker">Your updates</span><h2>Notifications <span>{unread.size}</span></h2></div><button className="notification-icon-button" type="button" aria-label="Close notifications" onClick={() => setOpen(false)}><X size={18}/></button></header>
      <div className="notification-tools"><span>{unread.size ? `${unread.size} unread` : "All caught up"}</span><button type="button" disabled={!unread.size} onClick={() => markRead(items.map(item => item.id))}><CheckCheck size={14}/>Mark all read</button></div>
      {error && <div className="notification-error" role="status">{error}<button type="button" onClick={() => refresh(true)}>Retry</button></div>}
      <div className="notification-list" aria-busy={loading}>
        {loading && items.length === 0 ? <div className="notification-loading" role="status" aria-label="Loading updates">
          {[0, 1, 2, 3].map(index => <div className="notification-loading-row" key={index} aria-hidden="true">
            <Skeleton width={38} height={38} radius={12} />
            <div className="notification-loading-copy"><Skeleton width="72%" height={12} radius={999} /><Skeleton width="92%" height={10} radius={999} /></div>
          </div>)}
        </div> : items.length === 0 ? <div className="notification-empty"><Bell size={28}/><strong>{error ? "Updates unavailable" : "No new updates"}</strong></div> : items.map(item => {
          const Icon = item.kind === "invitation" ? Mail : item.kind === "badge" ? Award : item.kind === "memory_love" ? Heart : item.kind === "memory_comment" ? MessageCircle : item.kind === "join_request" ? UsersRound : item.kind === "join_accepted" ? CheckCircle2 : item.kind === "join_rejected" ? XCircle : item.kind === "carpool_ride_offered" || item.kind === "carpool_request" || item.kind === "carpool_left" ? Car : item.kind === "moderator_request" || item.kind === "moderator_application_decided" ? UserCheck : item.kind === "moderation_report" || item.kind === "announcement_report_decided" || item.kind === "announcement_removed" ? Flag : item.kind === "student_venue_created" ? MapPin : Trophy;
          const ItemIcon = item.kind === "outing_cancelled" ? XCircle : item.kind === "carpool_cancelled" ? Car : Icon;
          const content = <><span className={`notification-item-icon notification-item-icon--${item.kind}`}><ItemIcon size={19}/></span><span className="notification-item-copy"><strong>{item.title}</strong><span>{item.detail}</span>{item.date && <time dateTime={item.date}>{new Date(item.date).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</time>}</span>{item.href !== null && <ChevronRight size={15}/>}</>;
          const className = `notification-item ${unread.has(item.id) ? "is-unread" : ""}`;
          if (item.href === null) return <button type="button" className={className} key={item.id} onClick={() => { markRead([item.id]); setOpen(false); trigger.current?.focus(); }}>{content}</button>;
          return <Link className={className} key={item.id} to={item.href} onClick={(event) => { markRead([item.id]); setOpen(false); if (item.kind === "invitation") { event.preventDefault(); trigger.current?.focus(); openInvitations(); } }}>{content}</Link>;
        })}
      </div>
    </section>}
  </div>;
}
