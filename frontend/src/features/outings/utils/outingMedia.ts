import type { SyntheticEvent } from "react";
import { imageDeliveryUrl } from "../../../shared/utils/imageDelivery";

export const DEFAULT_OUTING_IMAGE = "/images/outing-default.svg";

export function getOutingCoverSrc(imageUrl: string | null | undefined): string {
  const trimmed = imageUrl?.trim();
  return trimmed ? imageDeliveryUrl(trimmed, 1200) : DEFAULT_OUTING_IMAGE;
}

export function handleOutingImageError(
  event: SyntheticEvent<HTMLImageElement>,
): void {
  const img = event.currentTarget;
  if (img.dataset.fallbackApplied === "true") return;
  img.dataset.fallbackApplied = "true";
  img.src = DEFAULT_OUTING_IMAGE;
}
