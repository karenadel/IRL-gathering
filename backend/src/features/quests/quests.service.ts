import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";
import type { AuthContext } from "../auth/middleware";

const QUEST_TYPES = [
  "outings_attended",
  "outings_hosted",
  "reviews_written",
  "memories_shared",
  "comments_written",
  "interests_explored",
] as const;
type QuestType = (typeof QUEST_TYPES)[number];

// Ended quests stay visible for a week so a student can see what was missed
// instead of the card silently disappearing. Progress is never awarded late.
const ENDED_GRACE_MS = 7 * 24 * 60 * 60 * 1000;

const LEVEL_TITLES = ["Newcomer", "Explorer", "Regular", "Host", "Trailblazer", "Legend"];
const levelThreshold = (level: number) => 50 * level * (level - 1);

export function levelForPoints(points: number) {
  let level = 1;
  while (level < 100 && points >= levelThreshold(level + 1)) level += 1;
  const spanStart = levelThreshold(level);
  const spanEnd = levelThreshold(level + 1);
  return {
    level,
    levelTitle: LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)],
    pointsIntoLevel: points - spanStart,
    levelSpan: spanEnd - spanStart,
    pointsToNextLevel: spanEnd - points,
  };
}

/** Badge tier is presentation only; it is derived from the quest's reward. */
const badgeTier = (rewardPoints: number): "bronze" | "silver" | "gold" =>
  rewardPoints < 50 ? "bronze" : rewardPoints < 100 ? "silver" : "gold";

const inWindow = (value: Date, startAt: Date, endAt: Date) =>
  value >= startAt && value <= endAt;

function positiveId(value: unknown, label: string): number {
  const id = typeof value === "string" && /^[1-9]\d*$/.test(value) ? Number(value) : NaN;
  if (!Number.isSafeInteger(id)) throw new AppError(400, "VALIDATION_ERROR", `Invalid ${label}`);
  return id;
}

function bodyObject(value: unknown, keys: string[]): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
    Object.keys(value).some((key) => !keys.includes(key))) {
    throw new AppError(400, "VALIDATION_ERROR", "Invalid request body");
  }
  return value as Record<string, unknown>;
}

function textField(value: unknown, label: string, max: number, required = true): string | null {
  if (value === undefined || value === null) {
    if (required) throw new AppError(400, "VALIDATION_ERROR", `${label} is required`);
    return null;
  }
  if (typeof value !== "string") throw new AppError(400, "VALIDATION_ERROR", `${label} must be text`);
  const text = value.trim();
  if (!text || text.length > max) {
    throw new AppError(400, "VALIDATION_ERROR", `${label} must be 1–${max} characters`);
  }
  return text;
}

function dateField(value: unknown, label: string): Date {
  if (typeof value !== "string" || !value.trim()) {
    throw new AppError(400, "VALIDATION_ERROR", `${label} is required`);
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new AppError(400, "VALIDATION_ERROR", `Invalid ${label}`);
  return date;
}

export function questInputFrom(value: unknown) {
  const body = bodyObject(value, [
    "questName", "description", "questType", "targetValue", "rewardPoints",
    "startAt", "endAt", "isEnabled", "badgeId",
  ]);
  const questName = textField(body.questName, "Quest name", 150)!;
  const description = body.description == null ? null : textField(body.description, "Description", 4000, false);
  if (typeof body.questType !== "string" || !QUEST_TYPES.includes(body.questType as QuestType)) {
    throw new AppError(400, "VALIDATION_ERROR", `Quest type must be one of: ${QUEST_TYPES.join(", ")}`);
  }
  if (!Number.isInteger(body.targetValue) || (body.targetValue as number) < 1 ||
    (body.targetValue as number) > 1000) {
    throw new AppError(400, "VALIDATION_ERROR", "Target must be a whole number from 1 to 1000");
  }
  if (!Number.isInteger(body.rewardPoints) || (body.rewardPoints as number) < 0 ||
    (body.rewardPoints as number) > 10000) {
    throw new AppError(400, "VALIDATION_ERROR", "Reward points must be a whole number from 0 to 10000");
  }
  const startAt = dateField(body.startAt, "Start time");
  const endAt = dateField(body.endAt, "End time");
  if (endAt <= startAt) throw new AppError(400, "VALIDATION_ERROR", "End time must be after start time");
  if (body.isEnabled !== undefined && typeof body.isEnabled !== "boolean") {
    throw new AppError(400, "VALIDATION_ERROR", "isEnabled must be a boolean");
  }
  let badgeId: number | null = null;
  if (body.badgeId !== undefined && body.badgeId !== null) {
    if (!Number.isInteger(body.badgeId) || (body.badgeId as number) < 1) {
      throw new AppError(400, "VALIDATION_ERROR", "Invalid badge ID");
    }
    badgeId = body.badgeId as number;
  }
  return {
    questName,
    description,
    questType: body.questType as QuestType,
    targetValue: body.targetValue as number,
    rewardPoints: body.rewardPoints as number,
    startAt,
    endAt,
    isEnabled: body.isEnabled === undefined ? true : body.isEnabled,
    badgeId,
  };
}

export function badgeInputFrom(value: unknown) {
  const body = bodyObject(value, ["badgeName", "description", "badgeImageUrl"]);
  const badgeName = textField(body.badgeName, "Badge name", 100)!;
  const description = body.description == null ? null : textField(body.description, "Description", 2000, false);
  const badgeImageUrl = body.badgeImageUrl == null
    ? null : textField(body.badgeImageUrl, "Badge image URL", 2048, false)!;
  if (badgeImageUrl && !/^https:\/\//i.test(badgeImageUrl)) {
    throw new AppError(400, "VALIDATION_ERROR", "Badge image URL must use HTTPS");
  }
  return { badgeName, description, badgeImageUrl };
}

export function questEnabledFrom(value: unknown) {
  const body = bodyObject(value, ["isEnabled"]);
  if (typeof body.isEnabled !== "boolean") {
    throw new AppError(400, "VALIDATION_ERROR", "isEnabled must be a boolean");
  }
  return body.isEnabled;
}

export interface QuestUpdateInput {
  name: string;
  description: string | null | undefined;
  questType?: QuestType;
  targetValue?: number;
  rewardPoints?: number;
  startAt: Date;
  endAt: Date;
  isEnabled?: boolean;
  badgeId?: number | null;
}

export function questUpdateInputFrom(value: unknown): QuestUpdateInput {
  const body = bodyObject(value, [
    "name", "description", "questType", "targetValue", "rewardPoints",
    "startAt", "endAt", "isEnabled", "badgeId",
  ]);
  const name = textField(body.name, "Quest name", 150)!;
  const description = body.description === undefined
    ? undefined
    : body.description == null ? null : textField(body.description, "Description", 4000, false);
  let questType: QuestType | undefined;
  if (body.questType !== undefined) {
    if (typeof body.questType !== "string" || !QUEST_TYPES.includes(body.questType as QuestType)) {
      throw new AppError(400, "VALIDATION_ERROR", `Quest type must be one of: ${QUEST_TYPES.join(", ")}`);
    }
    questType = body.questType as QuestType;
  }
  let targetValue: number | undefined;
  if (body.targetValue !== undefined) {
    if (!Number.isInteger(body.targetValue) || (body.targetValue as number) < 1 ||
      (body.targetValue as number) > 1000) {
      throw new AppError(400, "VALIDATION_ERROR", "Target must be a whole number from 1 to 1000");
    }
    targetValue = body.targetValue as number;
  }
  let rewardPoints: number | undefined;
  if (body.rewardPoints !== undefined) {
    if (!Number.isInteger(body.rewardPoints) || (body.rewardPoints as number) < 0 ||
      (body.rewardPoints as number) > 10000) {
      throw new AppError(400, "VALIDATION_ERROR", "Reward points must be a whole number from 0 to 10000");
    }
    rewardPoints = body.rewardPoints as number;
  }
  const startAt = dateField(body.startAt, "Start time");
  const endAt = dateField(body.endAt, "End time");
  if (endAt <= startAt) throw new AppError(400, "VALIDATION_ERROR", "End time must be after start time");
  if (body.isEnabled !== undefined && typeof body.isEnabled !== "boolean") {
    throw new AppError(400, "VALIDATION_ERROR", "isEnabled must be a boolean");
  }
  let badgeId: number | null | undefined;
  if (body.badgeId !== undefined) {
    if (body.badgeId !== null && (!Number.isInteger(body.badgeId) || (body.badgeId as number) < 1)) {
      throw new AppError(400, "VALIDATION_ERROR", "Invalid badge ID");
    }
    badgeId = body.badgeId as number | null;
  }
  return {
    name,
    description,
    questType,
    targetValue,
    rewardPoints,
    startAt,
    endAt,
    ...(body.isEnabled === undefined ? {} : { isEnabled: body.isEnabled as boolean }),
    ...(badgeId === undefined ? {} : { badgeId }),
  };
}

export function badgeUpdateInputFrom(value: unknown) {
  const body = bodyObject(value, ["name", "description", "imageUrl"]);
  const badgeName = textField(body.name, "Badge name", 100)!;
  const description = body.description == null
    ? null
    : textField(body.description, "Description", 2000, false);
  const imageUrl = body.imageUrl == null
    ? null
    : textField(body.imageUrl, "Badge image URL", 2048, false)!;
  if (imageUrl && !/^https:\/\//i.test(imageUrl)) {
    throw new AppError(400, "VALIDATION_ERROR", "Badge image URL must use HTTPS");
  }
  return { badgeName, description, badgeImageUrl: imageUrl };
}

const adminQuestSelect = {
  questId: true, questName: true, description: true, questType: true,
  targetValue: true, rewardPoints: true, startAt: true, endAt: true, isEnabled: true,
  badge: { select: { badgeId: true, badgeName: true, description: true, badgeImageUrl: true } },
  _count: { select: { completions: true } },
} as const;

type AdminQuestRow = {
  questId: number; questName: string; description: string | null; questType: string;
  targetValue: number; rewardPoints: number; startAt: Date; endAt: Date; isEnabled: boolean;
  badge: { badgeId: number; badgeName: string; description: string | null; badgeImageUrl: string | null } | null;
  _count: { completions: number };
};

function questAdminView(quest: AdminQuestRow, now = new Date()) {
  return {
    id: String(quest.questId),
    name: quest.questName,
    description: quest.description,
    questType: quest.questType,
    targetValue: quest.targetValue,
    rewardPoints: quest.rewardPoints,
    startAt: quest.startAt,
    endAt: quest.endAt,
    isEnabled: quest.isEnabled,
    state: questState(quest, now),
    badge: badgeView(quest.badge),
    completionCount: quest._count.completions,
  };
}

const badgeView = (badge: { badgeId: number; badgeName: string; description: string | null; badgeImageUrl: string | null } | null) =>
  badge ? {
    id: String(badge.badgeId),
    name: badge.badgeName,
    description: badge.description,
    imageUrl: badge.badgeImageUrl,
  } : null;

function questState(
  quest: { isEnabled: boolean; startAt: Date; endAt: Date },
  now = new Date(),
): "paused" | "scheduled" | "ended" | "active" {
  if (!quest.isEnabled) return "paused";
  if (quest.startAt > now) return "scheduled";
  if (quest.endAt < now) return "ended";
  return "active";
}

export async function listAdminQuests() {
  const quests = await prisma.quest.findMany({
    orderBy: [{ startAt: "desc" }, { questId: "desc" }],
    select: {
      questId: true, questName: true, description: true, questType: true,
      targetValue: true, rewardPoints: true, startAt: true, endAt: true, isEnabled: true,
      badge: { select: { badgeId: true, badgeName: true, description: true, badgeImageUrl: true } },
      _count: { select: { completions: true } },
    },
  });
  const now = new Date();
  return quests.map((quest) => ({
    id: String(quest.questId),
    name: quest.questName,
    description: quest.description,
    questType: quest.questType,
    targetValue: quest.targetValue,
    rewardPoints: quest.rewardPoints,
    startAt: quest.startAt,
    endAt: quest.endAt,
    isEnabled: quest.isEnabled,
    state: questState(quest, now),
    badge: badgeView(quest.badge),
    completionCount: quest._count.completions,
  }));
}

export async function createQuest(auth: AuthContext, input: ReturnType<typeof questInputFrom>) {
  if (input.badgeId) {
    const badge = await prisma.badge.findUnique({ where: { badgeId: input.badgeId }, select: { badgeId: true } });
    if (!badge) throw new AppError(404, "BADGE_NOT_FOUND", "Badge does not exist");
  }
  const quest = await prisma.quest.create({
    data: { ...input, createdByAdminId: auth.user.userId },
    select: adminQuestSelect,
  });
  return questAdminView(quest);
}

export async function updateQuest(questId: number, input: QuestUpdateInput) {
  const existing = await prisma.quest.findUnique({
    where: { questId },
    select: {
      questId: true, description: true, questType: true, targetValue: true,
      rewardPoints: true, badgeId: true,
      _count: { select: { completions: true } },
    },
  });
  if (!existing) throw new AppError(404, "QUEST_NOT_FOUND", "Quest does not exist");
  const rewardsLocked = existing._count.completions > 0;
  if (rewardsLocked) {
    const lockedChanged =
      (input.questType !== undefined && input.questType !== existing.questType) ||
      (input.targetValue !== undefined && input.targetValue !== existing.targetValue) ||
      (input.rewardPoints !== undefined && input.rewardPoints !== existing.rewardPoints) ||
      (input.badgeId !== undefined && input.badgeId !== existing.badgeId);
    if (lockedChanged) {
      throw new AppError(
        409,
        "QUEST_REWARDS_LOCKED",
        "Completed quests keep their type, target, reward and badge",
      );
    }
  }
  const nextBadgeId = input.badgeId === undefined ? existing.badgeId : input.badgeId;
  if (!rewardsLocked && nextBadgeId !== null && input.badgeId !== undefined) {
    const badge = await prisma.badge.findUnique({
      where: { badgeId: nextBadgeId }, select: { badgeId: true },
    });
    if (!badge) throw new AppError(404, "BADGE_NOT_FOUND", "Badge does not exist");
  }
  const updated = await prisma.quest.update({
    where: { questId },
    data: {
      questName: input.name,
      ...(input.description === undefined ? {} : { description: input.description }),
      startAt: input.startAt,
      endAt: input.endAt,
      ...(input.isEnabled === undefined ? {} : { isEnabled: input.isEnabled }),
      ...(rewardsLocked ? {} : {
        questType: input.questType ?? (existing.questType),
        targetValue: input.targetValue ?? existing.targetValue,
        rewardPoints: input.rewardPoints ?? existing.rewardPoints,
        badgeId: nextBadgeId,
      }),
    },
    select: adminQuestSelect,
  });
  return questAdminView(updated);
}

export async function deleteQuest(questId: number) {
  const quest = await prisma.quest.findUnique({
    where: { questId },
    select: { questId: true, _count: { select: { completions: true } } },
  });
  if (!quest) throw new AppError(404, "QUEST_NOT_FOUND", "Quest does not exist");
  if (quest._count.completions > 0) {
    throw new AppError(
      409,
      "QUEST_HAS_COMPLETIONS",
      "Quests with completed student progress cannot be deleted; pause it instead",
    );
  }
  await prisma.quest.delete({ where: { questId } }).catch((error: unknown) => {
    if (typeof error === "object" && error !== null && "code" in error) {
      if (error.code === "P2025") throw new AppError(404, "QUEST_NOT_FOUND", "Quest does not exist");
      if (error.code === "P2003") {
        throw new AppError(
          409,
          "QUEST_HAS_COMPLETIONS",
          "Quests with completed student progress cannot be deleted; pause it instead",
        );
      }
    }
    throw error;
  });
}

export async function setQuestEnabled(questId: number, isEnabled: boolean) {
  // F14 simple procedure; route authorization and body validation happen first.
  const [result] = await prisma.$queryRaw<{ p_found: boolean }[]>`
    CALL "irl_set_quest_enabled"(${questId}::integer, ${isEnabled}::boolean, NULL::boolean)
  `;
  if (!result?.p_found) throw new AppError(404, "QUEST_NOT_FOUND", "Quest does not exist");
  return { id: String(questId), isEnabled };
}

export async function listBadges() {
  const badges = await prisma.badge.findMany({
    orderBy: { badgeId: "asc" },
    select: {
      badgeId: true, badgeName: true, description: true, badgeImageUrl: true,
      _count: { select: { quests: true } },
    },
  });
  return badges.map((badge) => ({
    ...badgeView(badge),
    questCount: badge._count.quests,
  }));
}

export async function createBadge(auth: AuthContext, input: ReturnType<typeof badgeInputFrom>) {
  // F14 simple procedure; the FK still ties each badge to its creator.
  const [result] = await prisma.$queryRaw<{ p_badge_id: number }[]>`
    CALL "irl_create_badge"(
      ${auth.user.userId}::integer,
      ${input.badgeName}::text,
      ${input.description}::text,
      ${input.badgeImageUrl}::text,
      NULL::integer
    )
  `;
  const badge = await prisma.badge.findUniqueOrThrow({
    where: { badgeId: result.p_badge_id },
    select: { badgeId: true, badgeName: true, description: true, badgeImageUrl: true },
  });
  return { ...badgeView(badge), questCount: 0 };
}

export async function updateBadge(badgeId: number, input: ReturnType<typeof badgeUpdateInputFrom>) {
  const updated = await prisma.badge.update({
    where: { badgeId },
    data: input,
    select: {
      badgeId: true, badgeName: true, description: true, badgeImageUrl: true,
      _count: { select: { quests: true } },
    },
  }).catch((error: unknown) => {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2025") {
      throw new AppError(404, "BADGE_NOT_FOUND", "Badge does not exist");
    }
    throw error;
  });
  return { ...badgeView(updated), questCount: updated._count.quests };
}

export async function deleteBadge(badgeId: number) {
  const badge = await prisma.badge.findUnique({
    where: { badgeId }, select: { badgeId: true },
  });
  if (!badge) throw new AppError(404, "BADGE_NOT_FOUND", "Badge does not exist");
  await prisma.badge.delete({ where: { badgeId } }).catch((error: unknown) => {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2025") {
      throw new AppError(404, "BADGE_NOT_FOUND", "Badge does not exist");
    }
    throw error;
  });
}

type AchievementRows = {
  attended: { endAt: Date; interestId: number }[];
  hosted: { endAt: Date }[];
  reviews: { createdAt: Date }[];
  memories: { createdAt: Date; outingId: number }[];
  comments: { createdAt: Date; memoryId: number }[];
};

/**
 * One read per source table keeps quest progress a single batch instead of a
 * query per quest. Counting in JS also lets each quest apply its own window.
 */
async function achievementRows(studentId: number): Promise<AchievementRows> {
  const [attended, hosted, reviews, memories, comments] = await Promise.all([
    prisma.participation.findMany({
      where: {
        studentId,
        joinStatus: "accepted",
        attendanceStatus: "attended",
        outing: { status: "completed" },
      },
      select: { outing: { select: { endAt: true, interestId: true } } },
    }),
    prisma.outing.findMany({
      where: { hostStudentId: studentId, status: "completed" },
      select: { endAt: true },
    }),
    prisma.review.findMany({ where: { studentId }, select: { createdAt: true } }),
    prisma.memory.findMany({ where: { studentId }, select: { createdAt: true, outingId: true } }),
    prisma.memoryComment.findMany({ where: { studentId }, select: { createdAt: true, memoryId: true } }),
  ]);

  return {
    attended: attended.map((row) => row.outing),
    hosted,
    reviews,
    memories,
    comments,
  };
}

function derivedProgress(
  rows: AchievementRows,
  type: QuestType,
  startAt: Date,
  endAt: Date,
): number {
  switch (type) {
    case "outings_attended":
      return rows.attended.filter((row) => inWindow(row.endAt, startAt, endAt)).length;
    case "outings_hosted":
      return rows.hosted.filter((row) => inWindow(row.endAt, startAt, endAt)).length;
    case "reviews_written":
      return rows.reviews.filter((row) => inWindow(row.createdAt, startAt, endAt)).length;
    case "memories_shared":
      // Multiple posts on one outing do not create extra rewards.
      return new Set(
        rows.memories.filter((row) => inWindow(row.createdAt, startAt, endAt))
          .map((row) => row.outingId),
      ).size;
    case "comments_written":
      // Repeating comments on the same Memory cannot farm progress.
      return new Set(
        rows.comments.filter((row) => inWindow(row.createdAt, startAt, endAt))
          .map((row) => row.memoryId),
      ).size;
    case "interests_explored":
      return new Set(
        rows.attended
          .filter((row) => inWindow(row.endAt, startAt, endAt))
          .map((row) => row.interestId),
      ).size;
    default:
      return 0;
  }
}

async function studentTotals(studentId: number) {
  const completions = await prisma.questCompletion.findMany({
    where: { studentId },
    select: {
      questId: true,
      quest: { select: { rewardPoints: true, badgeId: true } },
    },
  });
  const points = completions.reduce((sum, row) => sum + row.quest.rewardPoints, 0);
  const badges = new Set(
    completions
      .map((row) => row.quest.badgeId)
      .filter((badgeId): badgeId is number => badgeId !== null),
  ).size;

  return {
    points,
    badges,
    completed: completions.length,
    completedQuestIds: new Set(completions.map((row) => row.questId)),
  };
}

/** Rank is derived over the same active-student totals as the leaderboard. */
async function studentRank(studentId: number): Promise<number | null> {
  const [row] = await prisma.$queryRaw<{ rank: number }[]>`
    WITH totals AS (
      SELECT qc."studentId", SUM(q."rewardPoints")::integer AS points
      FROM "QuestCompletion" qc
      JOIN "Quest" q ON q."questId" = qc."questId"
      JOIN "User" u ON u."userId" = qc."studentId"
      WHERE u."deletedAt" IS NULL AND u."accountState" = 'active'
      GROUP BY qc."studentId"
    ), ranked AS (
      SELECT "studentId", points,
             ROW_NUMBER() OVER (ORDER BY points DESC, "studentId" ASC)::integer AS rank
      FROM totals
    )
    SELECT rank FROM ranked WHERE "studentId" = ${studentId}
  `;

  return row?.rank ?? null;
}

/**
 * Progress is always derived from current records inside the quest window,
 * never stored. Ended quests stay visible briefly with no claim button.
 */
export async function listStudentQuests(auth: AuthContext) {
  const studentId = auth.user.userId;
  const now = new Date();
  const [quests, rows, totals, rank] = await Promise.all([
    prisma.quest.findMany({
      where: {
        isEnabled: true,
        questType: { in: [...QUEST_TYPES] },
        startAt: { lte: now },
        endAt: { gte: new Date(now.getTime() - ENDED_GRACE_MS) },
      },
      select: {
        questId: true, questName: true, description: true, questType: true,
        targetValue: true, rewardPoints: true, startAt: true, endAt: true,
        badge: { select: { badgeId: true, badgeName: true, description: true, badgeImageUrl: true } },
      },
    }),
    achievementRows(studentId),
    studentTotals(studentId),
    studentRank(studentId),
  ]);

  const mapped = quests.map((quest) => {
    const progress = derivedProgress(
      rows,
      quest.questType as QuestType,
      quest.startAt,
      quest.endAt,
    );
    const completed = totals.completedQuestIds.has(quest.questId);
    const state = now > quest.endAt ? "ended" : "active";

    return {
      id: String(quest.questId),
      name: quest.questName,
      description: quest.description,
      questType: quest.questType,
      targetValue: quest.targetValue,
      rewardPoints: quest.rewardPoints,
      startAt: quest.startAt,
      endAt: quest.endAt,
      progress,
      completed,
      canComplete: state === "active" && !completed && progress >= quest.targetValue,
      state,
      badge: badgeView(quest.badge),
    };
  });

  // Active quests first (soonest deadline), then recent misses.
  mapped.sort((left, right) => {
    if (left.state !== right.state) return left.state === "active" ? -1 : 1;
    return left.state === "active"
      ? left.endAt.getTime() - right.endAt.getTime()
      : right.endAt.getTime() - left.endAt.getTime();
  });

  return {
    quests: mapped,
    summary: {
      totalPoints: totals.points,
      ...levelForPoints(totals.points),
      rank,
      completedQuests: totals.completed,
      badges: totals.badges,
    },
  };
}

function procedureError(error: unknown): never {
  const message = error instanceof Error ? error.message : String(error);
  if (message.includes("QUEST_NOT_FOUND")) {
    throw new AppError(404, "QUEST_NOT_FOUND", "Quest does not exist");
  }
  if (message.includes("QUEST_ALREADY_COMPLETED")) {
    throw new AppError(409, "QUEST_ALREADY_COMPLETED", "Quest already completed");
  }
  if (message.includes("QUEST_INACTIVE")) {
    throw new AppError(409, "QUEST_INACTIVE", "Quest is not active");
  }
  if (message.includes("QUEST_PROGRESS_INCOMPLETE")) {
    throw new AppError(409, "QUEST_PROGRESS_INCOMPLETE", "Quest target has not been reached");
  }
  if (message.includes("STUDENT_NOT_ELIGIBLE") || message.includes("QUEST_TYPE_UNSUPPORTED")) {
    throw new AppError(409, "QUEST_NOT_ELIGIBLE", "Quest cannot be completed by this account");
  }
  throw error;
}

export async function completeQuest(auth: AuthContext, questId: number) {
  let result: { p_completed_at: Date; p_reward_points: number; p_badge_id: number | null } | undefined;
  try {
    // F14: the procedure re-checks eligibility and progress under a quest row
    // lock, then inserts the completion once. The composite primary key is a
    // second guard against concurrent awards.
    [result] = await prisma.$queryRaw<
      { p_completed_at: Date; p_reward_points: number; p_badge_id: number | null }[]
    >`CALL "irl_complete_quest"(
      ${auth.user.userId}::integer,
      ${questId}::integer,
      NULL::timestamptz,
      NULL::integer,
      NULL::integer
    )`;
  } catch (error) {
    procedureError(error);
  }
  const quest = await prisma.quest.findUniqueOrThrow({
    where: { questId },
    select: { badge: { select: { badgeId: true, badgeName: true, description: true, badgeImageUrl: true } } },
  });
  return {
    questId: String(questId),
    completedAt: result!.p_completed_at,
    rewardPoints: result!.p_reward_points,
    badge: badgeView(quest.badge),
  };
}

export async function listEarnedBadges(auth: AuthContext) {
  const rows = await prisma.questCompletion.findMany({
    where: { studentId: auth.user.userId, quest: { badgeId: { not: null } } },
    orderBy: { completedAt: "asc" },
    select: {
      completedAt: true,
      quest: {
        select: {
          questName: true,
          rewardPoints: true,
          badge: { select: {
            badgeId: true, badgeName: true, description: true, badgeImageUrl: true,
          } },
        },
      },
    },
  });

  // Two quests may award the same badge; the badge wall shows it once, with
  // the earliest award date. The leaderboard already counts distinct badges.
  const seen = new Set<number>();
  const badges: Record<string, unknown>[] = [];
  for (const row of rows) {
    const badge = row.quest.badge;
    if (!badge || seen.has(badge.badgeId)) continue;
    seen.add(badge.badgeId);
    badges.push({
      ...badgeView(badge),
      tier: badgeTier(row.quest.rewardPoints),
      questName: row.quest.questName,
      earnedAt: row.completedAt,
    });
  }

  return badges;
}

type LeaderboardTotals = { studentId: number; points: number; badges: number; rank: number };

export async function questLeaderboard(auth: AuthContext) {
  // Totals include every recorded completion, including paused or ended
  // quests: earned points are history, not a live quest state. Deleted and
  // inactive students are excluded, matching the account-visibility rules.
  const [rows, meRows] = await Promise.all([
    prisma.$queryRaw<LeaderboardTotals[]>`
      WITH totals AS (
        SELECT qc."studentId", SUM(q."rewardPoints")::integer AS points,
               COUNT(DISTINCT q."badgeId")::integer AS badges
        FROM "QuestCompletion" qc
        JOIN "Quest" q ON q."questId" = qc."questId"
        JOIN "User" u ON u."userId" = qc."studentId"
        WHERE u."deletedAt" IS NULL AND u."accountState" = 'active'
        GROUP BY qc."studentId"
      ), ranked AS (
        SELECT "studentId", points, badges,
               ROW_NUMBER() OVER (ORDER BY points DESC, "studentId" ASC)::integer AS rank
        FROM totals
      )
      SELECT * FROM ranked ORDER BY rank LIMIT 20
    `,
    prisma.$queryRaw<LeaderboardTotals[]>`
      WITH totals AS (
        SELECT qc."studentId", SUM(q."rewardPoints")::integer AS points,
               COUNT(DISTINCT q."badgeId")::integer AS badges
        FROM "QuestCompletion" qc
        JOIN "Quest" q ON q."questId" = qc."questId"
        JOIN "User" u ON u."userId" = qc."studentId"
        WHERE u."deletedAt" IS NULL AND u."accountState" = 'active'
        GROUP BY qc."studentId"
      ), ranked AS (
        SELECT "studentId", points, badges,
               ROW_NUMBER() OVER (ORDER BY points DESC, "studentId" ASC)::integer AS rank
        FROM totals
      )
      SELECT * FROM ranked WHERE "studentId" = ${auth.user.userId}
    `,
  ]);

  const users = await prisma.user.findMany({
    where: {
      userId: {
        in: [...rows.map((row) => row.studentId), auth.user.userId],
      },
    },
    select: { userId: true, fullName: true, profilePhotoUrl: true },
  });
  const byId = new Map(users.map((user) => [user.userId, user]));
  const studentSummary = (studentId: number) => {
    const user = byId.get(studentId);
    return {
      id: String(studentId),
      fullName: user?.fullName ?? "Student",
      ...(user?.profilePhotoUrl ? { profilePhotoUrl: user.profilePhotoUrl } : {}),
    };
  };

  const me = meRows[0];
  return {
    leaderboard: rows.map((row) => ({
      rank: row.rank,
      student: studentSummary(row.studentId),
      points: row.points,
      badges: row.badges,
      ...levelForPoints(row.points),
    })),
    me: me
      ? {
          rank: me.rank,
          points: me.points,
          badges: me.badges,
          student: studentSummary(me.studentId),
          ...levelForPoints(me.points),
        }
      : null,
  };
}

export const questIdFrom = (value: unknown) => positiveId(value, "quest ID");
export const badgeIdFrom = (value: unknown) => positiveId(value, "badge ID");
