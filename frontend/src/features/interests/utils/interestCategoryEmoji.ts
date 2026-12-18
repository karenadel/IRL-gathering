const categoryEmojis = new Map<string, string>([
  ["sport", "⚽"],
  ["sports", "⚽"],
  ["music", "🎵"],
  ["art", "🎨"],
  ["arts", "🎨"],
  ["technology", "💻"],
  ["outdoors", "🌿"],
  ["social", "🤝"],
  ["community", "💛"],
  ["culture", "🏛️"],
  ["gaming", "🎮"],
  ["food", "🍽️"],
  ["travel", "✈️"],
  ["fitness", "💪"],
  ["reading", "📚"],
  ["education", "📚"],
  ["volunteering", "💛"],
]);

const interestEmojis = new Map<string, string>([
  ["football", "⚽"],
  ["soccer", "⚽"],
  ["basketball", "🏀"],
  ["tennis", "🎾"],
  ["swimming", "🏊"],
  ["running", "🏃"],
  ["cycling", "🚴"],
  ["yoga", "🧘"],
  ["hiking", "🥾"],
  ["camping", "🏕️"],
  ["photography", "📸"],
  ["painting", "🎨"],
  ["drawing", "✏️"],
  ["cinema", "🎬"],
  ["film", "🎬"],
  ["movies", "🎬"],
  ["music", "🎵"],
  ["board games", "🎲"],
  ["chess", "♟️"],
  ["gaming", "🎮"],
  ["video games", "🎮"],
  ["coding", "💻"],
  ["programming", "💻"],
  ["robotics", "🤖"],
  ["volunteering", "💛"],
  ["food tours", "🍜"],
  ["food", "🍽️"],
  ["coffee", "☕"],
  ["cooking", "🍳"],
  ["museums", "🏛️"],
  ["reading", "📚"],
  ["books", "📚"],
  ["debate", "🗣️"],
]);

export function interestCategoryEmoji(category: string | null | undefined): string {
  return categoryEmojis.get(category?.trim().toLowerCase() ?? "") ?? "⭐";
}

const CUSTOM_EMOJI_STORAGE_KEY = "irl.customInterestEmojis.v1";

function readCustomEmojiStore(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(CUSTOM_EMOJI_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, string>)
      : {};
  } catch {
    return {};
  }
}

export function saveCustomInterestEmoji(
  interestId: number | string,
  emoji: string | null,
): void {
  if (typeof window === "undefined") return;
  try {
    const store = readCustomEmojiStore();
    const key = String(interestId);
    if (!emoji) {
      delete store[key];
    } else {
      store[key] = emoji;
    }
    window.localStorage.setItem(CUSTOM_EMOJI_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota or private-mode restrictions safely.
  }
}

export function getCustomInterestEmoji(
  interestId?: number | string | null,
): string | null {
  if (interestId === undefined || interestId === null || interestId === "") {
    return null;
  }
  return readCustomEmojiStore()[String(interestId)] ?? null;
}

export function interestEmoji(
  name: string | null | undefined,
  category?: string | null | undefined,
  icon?: string | null
): string {
  const key = name?.trim().toLowerCase() ?? "";
  return icon || (interestEmojis.get(key) ?? interestCategoryEmoji(category));
}
