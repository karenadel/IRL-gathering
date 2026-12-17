export const COVER_TONES = [
  "berry",
  "plum",
  "lavender",
  "rose",
  "amber",
  "emerald",
] as const;

export type AnnouncementCoverTone = (typeof COVER_TONES)[number];

export function announcementCoverTone(category: string): AnnouncementCoverTone {
  let hash = 0;
  for (let index = 0; index < category.length; index += 1) {
    hash = (hash * 31 + category.charCodeAt(index)) >>> 0;
  }
  return COVER_TONES[hash % COVER_TONES.length];
}
