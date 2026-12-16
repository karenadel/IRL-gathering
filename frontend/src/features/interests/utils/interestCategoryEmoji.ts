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

export function interestCategoryEmoji(category: string | null | undefined): string {
  return categoryEmojis.get(category?.trim().toLowerCase() ?? "") ?? "⭐";
}
