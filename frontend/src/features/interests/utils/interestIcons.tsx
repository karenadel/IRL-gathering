import {
  Backpack,
  Bike,
  BookOpen,
  Bot,
  Brain,
  Brush,
  Cake,
  Camera,
  ChefHat,
  Clapperboard,
  Code,
  Coffee,
  Compass,
  Crown,
  CupSoda,
  Dices,
  Disc3,
  Drama,
  Drum,
  Dumbbell,
  Film,
  FlaskConical,
  Flower2,
  Footprints,
  Gamepad2,
  Glasses,
  Globe,
  GraduationCap,
  Guitar,
  Handshake,
  Headphones,
  Heart,
  IceCreamCone,
  Laptop,
  Leaf,
  Mic,
  Moon,
  Music,
  Paintbrush,
  Palette,
  PartyPopper,
  Pencil,
  Piano,
  Pizza,
  Plane,
  Popcorn,
  Puzzle,
  Rocket,
  Sailboat,
  Scissors,
  Settings,
  Sparkles,
  Sun,
  Target,
  Telescope,
  Tent,
  Ticket,
  Trees,
  Trophy,
  Users,
  Utensils,
  Volleyball,
  Waves,
  type LucideIcon,
} from "lucide-react";

export type InterestIconGroupId =
  | "sports"
  | "creative"
  | "music"
  | "games"
  | "food"
  | "outdoors"
  | "learning"
  | "social"
  | "wellness";

export interface InterestIconDefinition {
  key: string;
  label: string;
  group: InterestIconGroupId;
  keywords: string[];
  Icon: LucideIcon;
}

export interface InterestIconGroup {
  id: InterestIconGroupId;
  label: string;
}

export const INTEREST_ICON_GROUPS: readonly InterestIconGroup[] = [
  { id: "sports", label: "Sports & Fitness" },
  { id: "creative", label: "Creative" },
  { id: "music", label: "Music" },
  { id: "games", label: "Games & Tech" },
  { id: "food", label: "Food & Drink" },
  { id: "outdoors", label: "Outdoors & Travel" },
  { id: "learning", label: "Learning" },
  { id: "social", label: "Social & Culture" },
  { id: "wellness", label: "Wellness" },
];

export const INTEREST_ICONS: readonly InterestIconDefinition[] = [
  // Sports & Fitness
  { key: "trophy", label: "Football / Sports", group: "sports", keywords: ["football", "soccer", "sport", "sports", "match", "tournament", "trophy"], Icon: Trophy },
  { key: "volleyball", label: "Basketball / Ball", group: "sports", keywords: ["basketball", "volleyball", "handball", "court"], Icon: Volleyball },
  { key: "dumbbell", label: "Fitness & Gym", group: "sports", keywords: ["fitness", "gym", "workout", "weights", "strength"], Icon: Dumbbell },
  { key: "bike", label: "Cycling", group: "sports", keywords: ["cycling", "bike", "bicycle", "ride"], Icon: Bike },
  { key: "waves", label: "Swimming", group: "sports", keywords: ["swimming", "swim", "pool", "water", "diving"], Icon: Waves },
  { key: "footprints", label: "Running & Track", group: "sports", keywords: ["running", "run", "jogging", "marathon", "walking"], Icon: Footprints },
  { key: "target", label: "Tennis / Precision", group: "sports", keywords: ["tennis", "padel", "badminton", "archery", "target", "squash"], Icon: Target },

  // Creative
  { key: "camera", label: "Camera", group: "creative", keywords: ["photo", "photography", "camera", "portrait", "analog"], Icon: Camera },
  { key: "palette", label: "Palette & Art", group: "creative", keywords: ["art", "arts", "painting", "creative", "design", "color"], Icon: Palette },
  { key: "pencil", label: "Sketching", group: "creative", keywords: ["drawing", "sketch", "sketching", "illustration", "writing"], Icon: Pencil },
  { key: "paintbrush", label: "Paintbrush", group: "creative", keywords: ["watercolor", "acrylic", "oil", "brush", "canvas"], Icon: Paintbrush },
  { key: "brush", label: "Studio Craft", group: "creative", keywords: ["calligraphy", "pottery", "mural"], Icon: Brush },
  { key: "drama", label: "Theater", group: "creative", keywords: ["theater", "theatre", "drama", "acting", "improv"], Icon: Drama },
  { key: "film", label: "Cinema & Film", group: "creative", keywords: ["film", "cinema", "movies", "filmmaking"], Icon: Film },
  { key: "clapperboard", label: "Director Cut", group: "creative", keywords: ["video", "production", "short film"], Icon: Clapperboard },
  { key: "scissors", label: "Craft Tools", group: "creative", keywords: ["craft", "crafts", "diy", "origami", "sewing", "fashion"], Icon: Scissors },

  // Music
  { key: "music", label: "Music Note", group: "music", keywords: ["music", "choir", "band", "jam", "melody"], Icon: Music },
  { key: "headphones", label: "Headphones", group: "music", keywords: ["listening", "playlist", "podcast", "audio", "lofi"], Icon: Headphones },
  { key: "guitar", label: "Guitar", group: "music", keywords: ["guitar", "acoustic", "indie", "rock"], Icon: Guitar },
  { key: "piano", label: "Piano & Keys", group: "music", keywords: ["piano", "keyboard", "classical", "synth"], Icon: Piano },
  { key: "mic", label: "Microphone", group: "music", keywords: ["singing", "karaoke", "vocals", "rap", "open mic", "spoken word"], Icon: Mic },
  { key: "disc", label: "Vinyl Record", group: "music", keywords: ["vinyl", "dj", "electronic", "jazz", "record"], Icon: Disc3 },
  { key: "drum", label: "Percussion", group: "music", keywords: ["drum", "drums", "percussion", "beat"], Icon: Drum },

  // Games & Technology
  { key: "gamepad", label: "Game Controller", group: "games", keywords: ["gaming", "video games", "esports", "fifa", "console"], Icon: Gamepad2 },
  { key: "dices", label: "Board Games", group: "games", keywords: ["board games", "board", "tabletop", "dice", "dnd", "cards"], Icon: Dices },
  { key: "crown", label: "Chess & Strategy", group: "games", keywords: ["chess", "strategy", "checkers"], Icon: Crown },
  { key: "puzzle", label: "Puzzles & Escape", group: "games", keywords: ["puzzle", "escape room", "trivia", "quiz", "riddles"], Icon: Puzzle },
  { key: "laptop", label: "Tech & Laptop", group: "games", keywords: ["tech", "technology", "hackathon", "design systems"], Icon: Laptop },
  { key: "code", label: "Coding", group: "games", keywords: ["coding", "programming", "software", "web", "app", "dev"], Icon: Code },
  { key: "glasses", label: "VR & Media", group: "games", keywords: ["vr", "ar", "xr", "3d"], Icon: Glasses },
  { key: "bot", label: "Robotics & AI", group: "games", keywords: ["robotics", "robot", "ai", "electronics", "arduino"], Icon: Bot },
  { key: "settings", label: "Engineering", group: "games", keywords: ["engineering", "mechanics", "maker", "hardware"], Icon: Settings },
  { key: "rocket", label: "Startups & Space", group: "games", keywords: ["rocket", "startup", "innovation", "aerospace", "entrepreneurship"], Icon: Rocket },

  // Food & Drink
  { key: "chef-hat", label: "Cooking", group: "food", keywords: ["cooking", "culinary", "kitchen", "recipe"], Icon: ChefHat },
  { key: "coffee", label: "Coffee & Cafes", group: "food", keywords: ["coffee", "cafe", "espresso", "matcha"], Icon: Coffee },
  { key: "cup-soda", label: "Tea & Drinks", group: "food", keywords: ["tea", "boba", "juice", "drinks", "hangout"], Icon: CupSoda },
  { key: "cake", label: "Baking & Pastries", group: "food", keywords: ["baking", "cake", "cupcake", "pastry", "dessert"], Icon: Cake },
  { key: "pizza", label: "Pizza & Casual Food", group: "food", keywords: ["pizza", "food", "food tours", "dinner", "street food"], Icon: Pizza },
  { key: "ice-cream", label: "Ice Cream", group: "food", keywords: ["ice cream", "gelato", "sweet", "waffles"], Icon: IceCreamCone },
  { key: "utensils", label: "Dining Out", group: "food", keywords: ["brunch", "restaurant", "tasting", "picnic"], Icon: Utensils },

  // Outdoors & Travel
  { key: "plane", label: "Travel & Trips", group: "outdoors", keywords: ["travel", "trip", "trips", "day trip", "explore"], Icon: Plane },
  { key: "tent", label: "Camping", group: "outdoors", keywords: ["camping", "camp", "desert", "bonfire", "stargazing"], Icon: Tent },
  { key: "compass", label: "Hiking & Trails", group: "outdoors", keywords: ["hiking", "hike", "trail", "adventure", "orientation"], Icon: Compass },
  { key: "backpack", label: "Backpacking", group: "outdoors", keywords: ["backpacking", "excursion", "field trip"], Icon: Backpack },
  { key: "sailboat", label: "Sailing & Nile", group: "outdoors", keywords: ["sailboat", "felucca", "kayaking", "boat", "nile"], Icon: Sailboat },
  { key: "trees", label: "Nature & Parks", group: "outdoors", keywords: ["outdoors", "nature", "park", "trees", "garden", "botanical"], Icon: Trees },
  { key: "sun", label: "Sunrise & Beach", group: "outdoors", keywords: ["sun", "sunrise", "sunset", "beach", "outdoor"], Icon: Sun },

  // Learning
  { key: "book", label: "Books & Reading", group: "learning", keywords: ["reading", "books", "book club", "literature", "poetry"], Icon: BookOpen },
  { key: "graduation-cap", label: "Study & Academic", group: "learning", keywords: ["education", "study", "workshop", "academic", "learning", "research"], Icon: GraduationCap },
  { key: "globe", label: "Languages & World", group: "learning", keywords: ["languages", "language", "culture", "exchange", "museums", "history"], Icon: Globe },
  { key: "telescope", label: "Astronomy", group: "learning", keywords: ["astronomy", "space", "stars", "observatory", "cosmos"], Icon: Telescope },
  { key: "flask", label: "Science Lab", group: "learning", keywords: ["science", "chemistry", "physics", "biology", "experiment"], Icon: FlaskConical },
  { key: "brain", label: "Debate & Ideas", group: "learning", keywords: ["debate", "philosophy", "psychology", "chess club", "thinking"], Icon: Brain },

  // Social & Culture
  { key: "users", label: "Community", group: "social", keywords: ["social", "networking", "meetup", "friends", "club"], Icon: Users },
  { key: "heart", label: "Kindness & Care", group: "social", keywords: ["kindness", "charity", "care", "support"], Icon: Heart },
  { key: "ticket", label: "Events & Shows", group: "social", keywords: ["ticket", "events", "concert", "standup", "comedy", "exhibition"], Icon: Ticket },
  { key: "popcorn", label: "Movie Night", group: "social", keywords: ["popcorn", "movie", "watch party", "screening"], Icon: Popcorn },
  { key: "party-popper", label: "Celebrations", group: "social", keywords: ["party", "festival", "celebration", "socializing"], Icon: PartyPopper },
  { key: "handshake", label: "Volunteering", group: "social", keywords: ["volunteering", "community", "mentoring", "service"], Icon: Handshake },

  // Wellness
  { key: "leaf", label: "Wellness & Nature", group: "wellness", keywords: ["wellness", "mindfulness", "eco", "sustainability", "tea time"], Icon: Leaf },
  { key: "flower", label: "Yoga & Flow", group: "wellness", keywords: ["yoga", "pilates", "meditation", "stretching", "calm"], Icon: Flower2 },
  { key: "moon", label: "Night Walks & Calm", group: "wellness", keywords: ["moon", "night", "stargaze", "evening", "journal"], Icon: Moon },
  { key: "sparkles", label: "Classic Spark", group: "wellness", keywords: ["general", "other", "sparkles", "lifestyle"], Icon: Sparkles },
];

const ICON_MAP = new Map<string, InterestIconDefinition>(
  INTEREST_ICONS.map((entry) => [entry.key, entry]),
);

const CATEGORY_DEFAULT_ICON: Record<string, string> = {
  sports: "trophy",
  sport: "trophy",
  fitness: "dumbbell",
  creative: "palette",
  art: "palette",
  arts: "palette",
  photography: "camera",
  music: "music",
  technology: "code",
  tech: "laptop",
  gaming: "gamepad",
  games: "dices",
  food: "pizza",
  culinary: "chef-hat",
  outdoors: "trees",
  travel: "plane",
  learning: "book",
  education: "graduation-cap",
  reading: "book",
  culture: "globe",
  social: "users",
  community: "handshake",
  volunteering: "handshake",
  wellness: "flower",
};

const STORAGE_KEY = "irl.interest.customIcons.v1";

function readCustomIconStore(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, string>)
      : {};
  } catch {
    return {};
  }
}

export function saveCustomInterestIconPreference(
  interestId: number | string,
  iconKey: string | null,
): void {
  if (typeof window === "undefined") return;
  try {
    const store = readCustomIconStore();
    const key = String(interestId);
    if (!iconKey || !ICON_MAP.has(iconKey)) {
      delete store[key];
    } else {
      store[key] = iconKey;
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota or private-mode restrictions safely.
  }
}

export function getStoredInterestIconKey(
  interestId?: number | string | null,
): string | null {
  if (interestId === undefined || interestId === null || interestId === "") {
    return null;
  }
  const store = readCustomIconStore();
  const key = store[String(interestId)];
  return key && ICON_MAP.has(key) ? key : null;
}

export function resolveDefaultInterestIconKey(
  name?: string | null,
  category?: string | null,
): string {
  const normalizedName = name?.trim().toLowerCase() ?? "";
  if (normalizedName) {
    // Exact keyword match first, then substring match for predictable naming.
    for (const entry of INTEREST_ICONS) {
      if (entry.keywords.includes(normalizedName)) {
        return entry.key;
      }
    }
    for (const entry of INTEREST_ICONS) {
      if (
        entry.keywords.some(
          (kw) => kw.length >= 3 && normalizedName.includes(kw),
        )
      ) {
        return entry.key;
      }
    }
  }

  const normalizedCategory = category?.trim().toLowerCase() ?? "";
  if (normalizedCategory) {
    if (CATEGORY_DEFAULT_ICON[normalizedCategory]) {
      return CATEGORY_DEFAULT_ICON[normalizedCategory];
    }
    for (const [catKey, iconKey] of Object.entries(CATEGORY_DEFAULT_ICON)) {
      if (normalizedCategory.includes(catKey)) {
        return iconKey;
      }
    }
  }

  return "sparkles";
}

export function resolveInterestIconKey(params: {
  id?: number | string | null;
  name?: string | null;
  category?: string | null;
  explicitIconKey?: string | null;
}): string {
  if (params.explicitIconKey && ICON_MAP.has(params.explicitIconKey)) {
    return params.explicitIconKey;
  }
  const stored = getStoredInterestIconKey(params.id);
  if (stored) {
    return stored;
  }
  return resolveDefaultInterestIconKey(params.name, params.category);
}

export function getInterestIconDefinition(iconKey: string): InterestIconDefinition {
  return ICON_MAP.get(iconKey) ?? ICON_MAP.get("sparkles")!;
}

export type CategoryThemeId =
  | "pink-lavender"
  | "peach-coral"
  | "coral-rose"
  | "purple-lavender"
  | "rose-peach"
  | "lavender-plum";

export interface CategoryColorTheme {
  id: CategoryThemeId;
  surfaceBg: string;
  selectedBg: string;
  borderColor: string;
  selectedBorder: string;
  bubbleBg: string;
  bubbleColor: string;
  badgeBg: string;
  badgeColor: string;
  accentDot: string;
}

const CATEGORY_THEMES: Record<CategoryThemeId, CategoryColorTheme> = {
  "pink-lavender": {
    id: "pink-lavender",
    surfaceBg: "linear-gradient(150deg, #fff5fa 0%, #f5eefb 100%)",
    selectedBg: "linear-gradient(135deg, #5a1230 0%, #8e4577 64%, #b9a5e8 100%)",
    borderColor: "rgba(217, 138, 174, 0.34)",
    selectedBorder: "#5a1230",
    bubbleBg: "linear-gradient(135deg, #f4b7d2 0%, #dcd0eb 100%)",
    bubbleColor: "#482039",
    badgeBg: "rgba(217, 138, 174, 0.18)",
    badgeColor: "#783b59",
    accentDot: "#d98aae",
  },
  "peach-coral": {
    id: "peach-coral",
    surfaceBg: "linear-gradient(150deg, #fff7f1 0%, #ffece1 100%)",
    selectedBg: "linear-gradient(135deg, #5a1230 0%, #b53f4b 64%, #ff7f6b 100%)",
    borderColor: "rgba(255, 127, 107, 0.32)",
    selectedBorder: "#9e3341",
    bubbleBg: "linear-gradient(135deg, #ffc9a8 0%, #ff9d8e 100%)",
    bubbleColor: "#481c28",
    badgeBg: "rgba(255, 127, 107, 0.16)",
    badgeColor: "#9c3627",
    accentDot: "#ff7f6b",
  },
  "coral-rose": {
    id: "coral-rose",
    surfaceBg: "linear-gradient(150deg, #fff4f3 0%, #fce8ef 100%)",
    selectedBg: "linear-gradient(135deg, #482039 0%, #9b2c55 62%, #ff7f6b 100%)",
    borderColor: "rgba(217, 138, 174, 0.36)",
    selectedBorder: "#7c1f44",
    bubbleBg: "linear-gradient(135deg, #ffa898 0%, #f4b7d2 100%)",
    bubbleColor: "#3c1428",
    badgeBg: "rgba(215, 91, 145, 0.15)",
    badgeColor: "#7c1f44",
    accentDot: "#ff7f6b",
  },
  "purple-lavender": {
    id: "purple-lavender",
    surfaceBg: "linear-gradient(150deg, #f8f5fe 0%, #ece4fb 100%)",
    selectedBg: "linear-gradient(135deg, #3c1c4e 0%, #6d4bb3 68%, #8e6fd8 100%)",
    borderColor: "rgba(142, 111, 216, 0.3)",
    selectedBorder: "#6543ad",
    bubbleBg: "linear-gradient(135deg, #dcd0eb 0%, #b9a5e8 100%)",
    bubbleColor: "#2e1645",
    badgeBg: "rgba(142, 111, 216, 0.15)",
    badgeColor: "#533598",
    accentDot: "#8e6fd8",
  },
  "rose-peach": {
    id: "rose-peach",
    surfaceBg: "linear-gradient(150deg, #fff8f2 0%, #fce9ef 100%)",
    selectedBg: "linear-gradient(135deg, #5a1230 0%, #964169 65%, #f4b7d2 100%)",
    borderColor: "rgba(217, 138, 174, 0.34)",
    selectedBorder: "#783b59",
    bubbleBg: "linear-gradient(135deg, #f4b7d2 0%, #ffc9a8 100%)",
    bubbleColor: "#482039",
    badgeBg: "rgba(217, 138, 174, 0.18)",
    badgeColor: "#783b59",
    accentDot: "#d98aae",
  },
  "lavender-plum": {
    id: "lavender-plum",
    surfaceBg: "linear-gradient(150deg, #fbf7ef 0%, #f1e8f7 100%)",
    selectedBg: "linear-gradient(135deg, #25111e 0%, #482039 62%, #8e6fd8 100%)",
    borderColor: "rgba(72, 32, 57, 0.22)",
    selectedBorder: "#482039",
    bubbleBg: "linear-gradient(135deg, #e5d8f4 0%, #c9b5e0 100%)",
    bubbleColor: "#25111e",
    badgeBg: "rgba(72, 32, 57, 0.1)",
    badgeColor: "#482039",
    accentDot: "#783b59",
  },
};

export function resolveCategoryTheme(category?: string | null): CategoryColorTheme {
  const cat = category?.trim().toLowerCase() ?? "";

  if (
    cat.includes("sport") ||
    cat.includes("fitness") ||
    cat.includes("wellness") ||
    cat.includes("health")
  ) {
    return CATEGORY_THEMES["coral-rose"];
  }
  if (
    cat.includes("outdoor") ||
    cat.includes("travel") ||
    cat.includes("adventure") ||
    cat.includes("nature")
  ) {
    return CATEGORY_THEMES["peach-coral"];
  }
  if (
    cat.includes("tech") ||
    cat.includes("game") ||
    cat.includes("gaming") ||
    cat.includes("coding")
  ) {
    return CATEGORY_THEMES["purple-lavender"];
  }
  if (
    cat.includes("art") ||
    cat.includes("creative") ||
    cat.includes("music") ||
    cat.includes("photo")
  ) {
    return CATEGORY_THEMES["pink-lavender"];
  }
  if (
    cat.includes("learn") ||
    cat.includes("education") ||
    cat.includes("read") ||
    cat.includes("book") ||
    cat.includes("culture")
  ) {
    return CATEGORY_THEMES["lavender-plum"];
  }
  if (
    cat.includes("social") ||
    cat.includes("food") ||
    cat.includes("community") ||
    cat.includes("volunteer")
  ) {
    return CATEGORY_THEMES["rose-peach"];
  }

  return CATEGORY_THEMES["pink-lavender"];
}

interface InterestIconProps {
  id?: number | string | null;
  name?: string | null;
  category?: string | null;
  explicitIconKey?: string | null;
  size?: number;
  strokeWidth?: number;
  className?: string;
}

export function InterestIcon({
  id,
  name,
  category,
  explicitIconKey,
  size = 18,
  strokeWidth = 2,
  className,
}: InterestIconProps) {
  const iconKey = resolveInterestIconKey({
    id,
    name,
    category,
    explicitIconKey,
  });
  const { Icon } = getInterestIconDefinition(iconKey);
  return <Icon size={size} strokeWidth={strokeWidth} className={className} aria-hidden="true" />;
}
