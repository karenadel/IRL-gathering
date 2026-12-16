import type { SyntheticEvent } from "react";

export const DEFAULT_OUTING_IMAGE = "/images/outing-default.svg";

export function getOutingCoverSrc(imageUrl: string | null | undefined): string {
  const trimmed = imageUrl?.trim();
  return trimmed ? trimmed : DEFAULT_OUTING_IMAGE;
}

export function handleOutingImageError(
  event: SyntheticEvent<HTMLImageElement>,
): void {
  const img = event.currentTarget;
  if (img.dataset.fallbackApplied === "true") return;
  img.dataset.fallbackApplied = "true";
  img.src = DEFAULT_OUTING_IMAGE;
}
