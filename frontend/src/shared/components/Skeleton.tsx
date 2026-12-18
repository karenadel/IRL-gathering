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
