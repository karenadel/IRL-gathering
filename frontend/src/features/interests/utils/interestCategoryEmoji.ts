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

export function interestEmoji(
  name: string | null | undefined,
  category?: string | null | undefined,
  icon?: string | null
): string {
  const key = name?.trim().toLowerCase() ?? "";
  return icon || (interestEmojis.get(key) ?? interestCategoryEmoji(category));
}
