import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";
import type { AuthContext } from "../auth/middleware";

const QUEST_TYPES = ["outings_attended", "outings_hosted"] as const;
type QuestType = (typeof QUEST_TYPES)[number];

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

const badgeView = (badge: { badgeId: number; badgeName: string; description: string | null; badgeImageUrl: string | null } | null) =>
  badge ? {
    id: String(badge.badgeId),
    name: badge.badgeName,
    description: badge.description,
    imageUrl: badge.badgeImageUrl,
  } : null;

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
    select: {
      questId: true, questName: true, description: true, questType: true,
      targetValue: true, rewardPoints: true, startAt: true, endAt: true, isEnabled: true,
      badge: { select: { badgeId: true, badgeName: true, description: true, badgeImageUrl: true } },
    },
  });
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
    badge: badgeView(quest.badge),
    completionCount: 0,
  };
}

export async function setQuestEnabled(questId: number, isEnabled: boolean) {
  const changed = await prisma.quest.updateMany({ where: { questId }, data: { isEnabled } });
  if (changed.count === 0) throw new AppError(404, "QUEST_NOT_FOUND", "Quest does not exist");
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
  const badge = await prisma.badge.create({
    data: { ...input, createdByAdminId: auth.user.userId },
    select: { badgeId: true, badgeName: true, description: true, badgeImageUrl: true },
  });
  return { ...badgeView(badge), questCount: 0 };
}

/** Progress is always derived from current attendance/hosting rows, never stored. */
export async function listStudentQuests(auth: AuthContext) {
  const studentId = auth.user.userId;
  const now = new Date();
  const quests = await prisma.quest.findMany({
    where: { isEnabled: true, startAt: { lte: now }, endAt: { gte: now } },
    orderBy: [{ endAt: "asc" }, { questId: "asc" }],
    select: {
      questId: true, questName: true, description: true, questType: true,
      targetValue: true, rewardPoints: true, endAt: true,
      badge: { select: { badgeId: true, badgeName: true, description: true, badgeImageUrl: true } },
    },
  });
  const [attended, hosted, completions] = await Promise.all([
    prisma.participation.count({
      where: {
        studentId, joinStatus: "accepted", attendanceStatus: "attended",
        outing: { status: "completed" },
      },
    }),
    prisma.outing.count({ where: { hostStudentId: studentId, status: "completed" } }),
    prisma.questCompletion.findMany({
      where: { studentId, questId: { in: quests.map((quest) => quest.questId) } },
      select: { questId: true },
    }),
  ]);
  const completed = new Set(completions.map((row) => row.questId));
  return quests.map((quest) => {
    const progress = quest.questType === "outings_attended"
      ? attended : quest.questType === "outings_hosted" ? hosted : 0;
    return {
      id: String(quest.questId),
      name: quest.questName,
      description: quest.description,
      questType: quest.questType,
      targetValue: quest.targetValue,
      rewardPoints: quest.rewardPoints,
      endAt: quest.endAt,
      progress,
      completed: completed.has(quest.questId),
      canComplete: !completed.has(quest.questId) && progress >= quest.targetValue,
      badge: badgeView(quest.badge),
    };
  });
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
      quest: { select: { questName: true, badge: { select: {
        badgeId: true, badgeName: true, description: true, badgeImageUrl: true,
      } } } },
    },
  });
  return rows.map((row) => ({
    ...badgeView(row.quest.badge),
    questName: row.quest.questName,
    earnedAt: row.completedAt,
  }));
}

export async function questLeaderboard() {
  const rows = await prisma.$queryRaw<{ studentId: number; points: number; badges: number }[]>`
    SELECT qc."studentId" AS "studentId",
           SUM(q."rewardPoints")::integer AS "points",
           COUNT(DISTINCT q."badgeId")::integer AS "badges"
    FROM "QuestCompletion" qc
    JOIN "Quest" q ON q."questId" = qc."questId"
    JOIN "User" u ON u."userId" = qc."studentId"
    WHERE u."deletedAt" IS NULL AND u."accountState" = 'active'
    GROUP BY qc."studentId"
    ORDER BY "points" DESC, qc."studentId" ASC
    LIMIT 20
  `;
  const users = await prisma.user.findMany({
    where: { userId: { in: rows.map((row) => row.studentId) } },
    select: { userId: true, fullName: true },
  });
  const names = new Map(users.map((user) => [user.userId, user.fullName]));
  return rows.map((row, index) => ({
    rank: index + 1,
    student: { id: String(row.studentId), fullName: names.get(row.studentId) ?? "Student" },
    points: row.points,
    badges: row.badges,
  }));
}

export const questIdFrom = (value: unknown) => positiveId(value, "quest ID");
