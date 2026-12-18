import api from "../../../api/client";
import { refreshNotifications } from "../../notifications/notification-context";

export type QuestType =
  | "outings_attended"
  | "outings_hosted"
  | "reviews_written"
  | "memories_shared"
  | "comments_written"
  | "interests_explored";
export type QuestState = "active" | "scheduled" | "ended" | "paused";

export interface LevelProgress {
  level: number;
  levelTitle: string;
  pointsIntoLevel: number;
  levelSpan: number;
  pointsToNextLevel: number;
}

export interface QuestSummary extends LevelProgress {
  totalPoints: number;
  rank: number | null;
  completedQuests: number;
  badges: number;
}
export type ProposedStaffRole = "moderator" | "administrator";

export interface QuestBadge {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
}

export interface AdminQuest {
  id: string;
  name: string;
  description: string | null;
  questType: QuestType;
  targetValue: number;
  rewardPoints: number;
  startAt: string;
  endAt: string;
  isEnabled: boolean;
  state: QuestState;
  badge: QuestBadge | null;
  completionCount: number;
}

export interface AdminBadge extends QuestBadge {
  questCount: number;
}

export interface StudentQuest {
  id: string;
  name: string;
  description: string | null;
  questType: QuestType;
  targetValue: number;
  rewardPoints: number;
  startAt: string;
  endAt: string;
  state: Extract<QuestState, "active" | "ended">;
  progress: number;
  completed: boolean;
  canComplete: boolean;
  badge: QuestBadge | null;
}

export interface QuestCompletion {
  questId: string;
  completedAt: string;
  rewardPoints: number;
  badge: QuestBadge | null;
}

export interface EarnedBadge extends QuestBadge {
  questName: string;
  earnedAt: string;
  tier: "bronze" | "silver" | "gold";
}

export interface LeaderboardRow extends LevelProgress {
  rank: number;
  student: { id: string; fullName: string; profilePhotoUrl?: string | null };
  points: number;
  badges: number;
}

export interface CreateQuestInput {
  questName: string;
  description?: string;
  questType: QuestType;
  targetValue: number;
  rewardPoints: number;
  startAt: string;
  endAt: string;
  isEnabled: boolean;
  badgeId?: number;
}

export interface CreateBadgeInput {
  badgeName: string;
  description?: string;
  badgeImageUrl?: string;
}

export interface UpdateQuestInput {
  name?: string;
  description?: string | null;
  questType?: QuestType;
  targetValue?: number;
  rewardPoints?: number;
  startAt?: string;
  endAt?: string;
  badgeId?: number | null;
  isEnabled?: boolean;
}

export interface UpdateBadgeInput {
  name?: string;
  description?: string | null;
  imageUrl?: string | null;
}

export const getAdminQuests = async (): Promise<AdminQuest[]> => {
  const response = await api.get<{ quests: AdminQuest[] }>("/admin/quests");
  return response.data.quests;
};

export const createAdminQuest = async (
  input: CreateQuestInput
): Promise<AdminQuest> => {
  const response = await api.post<AdminQuest>("/admin/quests", input);
  return response.data;
};

export const setAdminQuestEnabled = async (
  questId: string,
  isEnabled: boolean
): Promise<void> => {
  await api.patch(`/admin/quests/${encodeURIComponent(questId)}`, { isEnabled });
};

export const updateAdminQuest = async (
  questId: string,
  input: UpdateQuestInput
): Promise<AdminQuest> => {
  const response = await api.patch<AdminQuest>(
    `/admin/quests/${encodeURIComponent(questId)}`,
    input
  );
  return response.data;
};

export const getAdminBadges = async (): Promise<AdminBadge[]> => {
  const response = await api.get<{ badges: AdminBadge[] }>("/admin/badges");
  return response.data.badges;
};

export const createAdminBadge = async (
  input: CreateBadgeInput
): Promise<AdminBadge> => {
  const response = await api.post<AdminBadge>("/admin/badges", input);
  return response.data;
};

export const updateAdminBadge = async (
  badgeId: string,
  input: UpdateBadgeInput
): Promise<QuestBadge> => {
  const response = await api.patch<{ badge: QuestBadge }>(
    `/admin/badges/${encodeURIComponent(badgeId)}`,
    input
  );
  return response.data.badge;
};

export const getStudentQuests = async (): Promise<{
  quests: StudentQuest[];
  summary: QuestSummary;
}> => {
  const response = await api.get<{ quests: StudentQuest[]; summary: QuestSummary }>("/quests");
  return response.data;
};

export const completeQuest = async (questId: string): Promise<QuestCompletion> => {
  const response = await api.post<QuestCompletion>(
    `/quests/${encodeURIComponent(questId)}/complete`
  );
  refreshNotifications();
  return response.data;
};

export const getEarnedBadges = async (): Promise<EarnedBadge[]> => {
  const response = await api.get<{ badges: EarnedBadge[] }>("/quests/badges");
  return response.data.badges;
};

export const getQuestLeaderboard = async (): Promise<{
  leaderboard: LeaderboardRow[];
  me: LeaderboardRow | null;
}> => {
  const response = await api.get<{ leaderboard: LeaderboardRow[]; me: LeaderboardRow | null }>(
    "/quests/leaderboard"
  );
  return response.data;
};
