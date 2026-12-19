import type { CSSProperties } from "react";

import "./Skeleton.css";

type SkeletonDimension = string | number;

interface SkeletonProps {
  width?: SkeletonDimension;
  height?: SkeletonDimension;
  radius?: SkeletonDimension;
  /** Use the lighter shimmer on dark surfaces. */
  onDark?: boolean;
  className?: string;
  style?: CSSProperties;
}

function dimension(value?: SkeletonDimension) {
  if (value === undefined) return undefined;
  return typeof value === "number" ? `${value}px` : value;
}

/** Shimmering placeholder block used for every loading state. */
export function Skeleton({
  width,
  height,
  radius,
  onDark = false,
  className,
  style,
}: SkeletonProps) {
  return (
    <span
      className={["ui-skeleton", onDark ? "ui-skeleton--on-dark" : "", className]
        .filter(Boolean)
        .join(" ")}
      style={{
        width: dimension(width),
        height: dimension(height),
        borderRadius: dimension(radius),
        ...style,
      }}
      aria-hidden="true"
    />
  );
}

interface SkeletonTextProps {
  lines?: number;
  widths?: Array<string | number>;
  onDark?: boolean;
  className?: string;
}

/** A stack of text-line skeleton bars. */
export function SkeletonText({
  lines = 3,
  widths,
  onDark = false,
  className,
}: SkeletonTextProps) {
  return (
    <div
      className={["ui-skeleton-text", className].filter(Boolean).join(" ")}
      aria-hidden="true"
    >
      {Array.from({ length: lines }, (_, index) => (
        <Skeleton
          key={index}
          width={
            widths?.[index] ??
            (lines > 1 && index === lines - 1 ? "68%" : "100%")
          }
          height={11}
          radius={999}
          onDark={onDark}
        />
      ))}
    </div>
  );
}

/** A few short bars standing in for a title that wraps onto two lines. */
function TitleLines({ wide = "86%", narrow = "58%" }: { wide?: string; narrow?: string }) {
  return (
    <div className="sk-title-lines" aria-hidden="true">
      <Skeleton width={wide} height={17} radius={6} />
      <Skeleton width={narrow} height={17} radius={6} />
    </div>
  );
}

/** Small icon dot + label row for card metadata. */
function MetaRows({ rows = 3 }: { rows?: number }) {
  const widths = ["74%", "62%", "70%", "54%"];
  return (
    <div className="sk-meta-list" aria-hidden="true">
      {Array.from({ length: rows }, (_, index) => (
        <div className="sk-meta-row" key={index}>
          <Skeleton width={14} height={14} radius={999} />
          <Skeleton width={widths[index % widths.length]} height={11} radius={999} />
        </div>
      ))}
    </div>
  );
}

/** Outing card placeholder shaped like the discover / hosting outing card. */
export function OutingCardSkeleton() {
  return (
    <article className="discover-card sk-outing-card" aria-hidden="true">
      <div className="discover-card__cover sk-cover">
        <Skeleton width="100%" height="100%" radius={0} className="sk-cover-img" />
        <Skeleton width={96} height={22} radius={999} className="sk-cover-tag" />
        <Skeleton width={36} height={36} radius={999} className="sk-cover-save" />
      </div>
      <div className="discover-card__body">
        <div className="sk-badge-row">
          <Skeleton width={74} height={20} radius={999} />
        </div>
        <TitleLines />
        <MetaRows rows={3} />
        <div className="discover-card__footer sk-card-footer">
          <div className="sk-price">
            <Skeleton width={56} height={13} radius={999} />
            <Skeleton width={72} height={9} radius={999} />
          </div>
          <Skeleton width={82} height={26} radius={999} />
        </div>
      </div>
    </article>
  );
}

/** Announcement card placeholder shaped like the noticeboard card / post. */
export function AnnouncementCardSkeleton({
  variant = "post",
}: {
  variant?: "card" | "post";
}) {
  const isPost = variant === "post";
  return (
    <article
      className={`ann-card sk-ann-card ${isPost ? "ann-card--post" : ""}`}
      aria-hidden="true"
    >
      <div className="ann-card__top">
        <Skeleton width={42} height={42} radius={14} />
        <div className="sk-ann-org">
          <Skeleton width="52%" height={11} radius={999} />
          <Skeleton width="34%" height={8} radius={999} />
        </div>
        <Skeleton width={40} height={40} radius={999} />
      </div>
      <div className="ann-card__body">
        <div className="sk-badge-row">
          <Skeleton width={84} height={25} radius={999} />
          <Skeleton width={110} height={25} radius={999} />
        </div>
        <TitleLines wide="88%" narrow="56%" />
        <div className="sk-text-lines">
          <Skeleton width="100%" height={11} radius={999} />
          <Skeleton width="94%" height={11} radius={999} />
          <Skeleton width="68%" height={11} radius={999} />
        </div>
        <div className="sk-coupon">
          <Skeleton width={34} height={34} radius={11} />
          <div className="sk-coupon-copy">
            <Skeleton width={78} height={9} radius={999} />
            <Skeleton width={112} height={14} radius={6} />
          </div>
          <Skeleton width={58} height={32} radius={999} />
        </div>
      </div>
      <div className="ann-card__footer sk-card-footer">
        <Skeleton width={96} height={12} radius={999} />
        <Skeleton width={88} height={36} radius={999} />
      </div>
    </article>
  );
}

/** Quest card placeholder shaped like the quest arcade card. */
export function QuestCardSkeleton() {
  return (
    <article className="qcard sk-quest-card" aria-hidden="true">
      <div className="qcard__top">
        <Skeleton width={48} height={48} radius={16} />
        <div className="sk-quest-heading">
          <Skeleton width={70} height={9} radius={999} />
          <Skeleton width="82%" height={17} radius={6} />
        </div>
        <Skeleton width={58} height={22} radius={999} />
      </div>
      <div className="sk-text-lines sk-quest-desc">
        <Skeleton width="100%" height={11} radius={999} />
        <Skeleton width="74%" height={11} radius={999} />
      </div>
      <div className="sk-progress-head">
        <Skeleton width={124} height={11} radius={999} />
        <Skeleton width={34} height={11} radius={999} />
      </div>
      <Skeleton width="100%" height={10} radius={999} />
      <div className="sk-quest-meta">
        <Skeleton width={94} height={22} radius={999} />
        <Skeleton width={86} height={18} radius={999} />
      </div>
      <div className="sk-quest-footer">
        <Skeleton width={132} height={11} radius={999} />
        <Skeleton width={92} height={36} radius={999} />
      </div>
    </article>
  );
}

/** Leaderboard placeholder: podium of three + ranked rows. */
export function LeaderboardSkeleton() {
  return (
    <div className="sk-leaderboard" aria-hidden="true">
      <div className="podium">
        {[2, 1, 3].map((rank) => (
          <div
            className={`podium-card podium-card--${rank} sk-podium-card`}
            key={rank}
          >
            <Skeleton width={48} height={48} radius={999} className="sk-podium-crown" />
            <Skeleton width={72} height={72} radius={999} />
            <Skeleton width="62%" height={14} radius={999} />
            <Skeleton width="48%" height={10} radius={999} />
            <Skeleton width={76} height={18} radius={999} />
            <Skeleton width={86} height={20} radius={999} />
          </div>
        ))}
      </div>
      <ol className="lb-list sk-lb-list">
        {[0, 1, 2, 3].map((index) => (
          <li className="lb-row sk-lb-row" key={index}>
            <Skeleton width={28} height={14} radius={999} />
            <Skeleton width={40} height={40} radius={999} />
            <div className="lb-row__student sk-lb-student">
              <Skeleton width="56%" height={13} radius={999} />
              <Skeleton width="40%" height={10} radius={999} />
            </div>
            <Skeleton width={56} height={20} radius={999} />
            <Skeleton width={58} height={14} radius={999} />
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Memory post placeholder shaped like the memory wall card. */
export function MemoryCardSkeleton({
  variant = "feed",
}: {
  variant?: "feed" | "grid";
}) {
  return (
    <article
      className={`mem-card mem-card--post mem-card--skeleton ${
        variant === "feed" ? "sk-mem-feed" : "sk-mem-grid"
      }`}
      aria-hidden="true"
    >
      <div className="mem-card__body">
        <header className="mem-card__head">
          <div className="mem-author">
            <Skeleton width={40} height={40} radius={999} />
            <div className="mem-card__skeleton-copy">
              <Skeleton width={118} height={12} radius={999} />
              <Skeleton width={64} height={9} radius={999} />
            </div>
          </div>
          <Skeleton width={134} height={28} radius={999} />
        </header>
        <div className="sk-text-lines sk-mem-note">
          <Skeleton width="96%" height={12} radius={999} />
          <Skeleton width="72%" height={12} radius={999} />
        </div>
      </div>
      <div className="mem-card__photo">
        <Skeleton width="100%" height="100%" radius={0} />
      </div>
      <div className="mem-card__body mem-card__body--footer">
        <div className="mem-card__actions">
          <Skeleton width={112} height={34} radius={999} />
          <Skeleton width={44} height={20} radius={999} />
        </div>
      </div>
    </article>
  );
}

/** Ticket-style card placeholder used across carpool, venues and keepsakes. */
export function TicketSkeleton({
  height = 146,
}: {
  height?: SkeletonDimension;
}) {
  const compact = typeof height === "number" && height <= 100;
  return (
    <div
      className={`ks-skeleton-ticket sk-ticket-skeleton ${
        compact ? "sk-ticket-skeleton--sm" : ""
      }`}
      style={{ height: dimension(height) }}
      aria-hidden="true"
    >
      <div className="sk-ticket-main">
        <Skeleton width={46} height={46} radius={14} />
        <div className="sk-ticket-copy">
          <Skeleton width="44%" height={15} radius={6} />
          <Skeleton width="68%" height={11} radius={999} />
          {!compact && <Skeleton width="52%" height={11} radius={999} />}
        </div>
      </div>
      {!compact && (
        <div className="sk-ticket-stub">
          <Skeleton width={72} height={24} radius={999} />
          <Skeleton width={54} height={11} radius={999} />
        </div>
      )}
    </div>
  );
}

/** Interest picker card placeholder: bubble icon, check circle and label. */
export function InterestCardSkeleton() {
  return (
    <div className="outing-interest-card sk-interest-card" aria-hidden="true">
      <div className="outing-interest-card-top">
        <Skeleton width={42} height={42} radius={14} />
        <Skeleton width={26} height={26} radius={999} />
      </div>
      <div className="sk-interest-copy">
        <Skeleton width="72%" height={15} radius={6} />
        <Skeleton width="46%" height={10} radius={999} />
      </div>
    </div>
  );
}

/** Recommended outing card placeholder for the student home dashboard. */
export function RecommendedOutingSkeleton() {
  return (
    <div className="sh-rec-card sk-sh-rec-card" aria-hidden="true">
      <div className="sh-rec-cover">
        <Skeleton width="100%" height="100%" radius={0} className="sk-cover-img" />
        <Skeleton width={86} height={22} radius={999} className="sk-cover-tag" />
        <Skeleton width={72} height={22} radius={999} className="sk-cover-save" />
      </div>
      <div className="sh-rec-body">
        <TitleLines wide="84%" narrow="56%" />
        <MetaRows rows={2} />
        <div className="sh-rec-foot sk-card-footer">
          <Skeleton width={62} height={24} radius={999} />
          <Skeleton width={82} height={12} radius={999} />
        </div>
      </div>
    </div>
  );
}

interface DetailLoadingSkeletonProps {
  /** Accessible label announced to assistive tech while loading. */
  label: string;
  className?: string;
}

/** Generic detail-panel skeleton: header, text blocks and fact tiles. */
export function DetailLoadingSkeleton({
  label,
  className,
}: DetailLoadingSkeletonProps) {
  return (
    <div
      className={["ui-skeleton-panel", className].filter(Boolean).join(" ")}
      role="status"
      aria-label={label}
    >
      <div className="ui-skeleton-panel__inner" aria-hidden="true">
        <div className="ui-skeleton-panel__row">
          <Skeleton width={56} height={56} radius={999} />
          <div className="ui-skeleton-panel__col">
            <Skeleton width={130} height={10} radius={999} />
            <Skeleton width="55%" height={22} radius={8} />
          </div>
        </div>
        <SkeletonText lines={3} />
        <div className="ui-skeleton-panel__grid">
          <Skeleton height={70} radius={12} />
          <Skeleton height={70} radius={12} />
          <Skeleton height={70} radius={12} />
        </div>
        <SkeletonText lines={4} />
      </div>
    </div>
  );
}
