import type { ReactNode } from "react";
import {
  Coffee,
  Compass,
  Dumbbell,
  Globe,
  Palette,
  Sparkles,
  Trees,
  Users,
} from "lucide-react";

export type CategoryTone =
  | "blush"
  | "lavender"
  | "cream"
  | "rose"
  | "plum"
  | "sand";

const CATEGORY_TONES: Record<string, CategoryTone> = {
  arts: "blush",
  culture: "lavender",
  outdoors: "cream",
  community: "rose",
  social: "plum",
  sports: "sand",
};

const TONE_ORDER: CategoryTone[] = [
  "blush",
  "lavender",
  "cream",
  "rose",
  "plum",
  "sand",
];

export function getCategoryTone(category: string | null): CategoryTone {
  if (!category) return "lavender";
  const key = category.trim().toLowerCase();
  if (CATEGORY_TONES[key]) return CATEGORY_TONES[key];

  let hash = 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return TONE_ORDER[hash % TONE_ORDER.length];
}

export function getCategoryIcon(category: string | null): ReactNode {
  const key = (category ?? "").trim().toLowerCase();
  if (key.includes("art") || key.includes("music") || key.includes("design")) {
    return <Palette size={14} aria-hidden="true" />;
  }
  if (key.includes("outdoor") || key.includes("nature") || key.includes("hike")) {
    return <Trees size={14} aria-hidden="true" />;
  }
  if (key.includes("communit") || key.includes("volunteer")) {
    return <Users size={14} aria-hidden="true" />;
  }
  if (key.includes("social") || key.includes("food") || key.includes("coffee")) {
    return <Coffee size={14} aria-hidden="true" />;
  }
  if (key.includes("sport") || key.includes("fit") || key.includes("run")) {
    return <Dumbbell size={14} aria-hidden="true" />;
  }
  if (key.includes("cultur") || key.includes("film") || key.includes("book")) {
    return <Globe size={14} aria-hidden="true" />;
  }
  if (key.includes("travel") || key.includes("explore")) {
    return <Compass size={14} aria-hidden="true" />;
  }
  return <Sparkles size={14} aria-hidden="true" />;
}
