import api from "../../../api/client";

export type QuestType = "outings_attended" | "outings_hosted";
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
  endAt: string;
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
}

export interface LeaderboardRow {
  rank: number;
  student: { id: string; fullName: string };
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

export const getStudentQuests = async (): Promise<StudentQuest[]> => {
  const response = await api.get<{ quests: StudentQuest[] }>("/quests");
  return response.data.quests;
};

export const completeQuest = async (questId: string): Promise<QuestCompletion> => {
  const response = await api.post<QuestCompletion>(
    `/quests/${encodeURIComponent(questId)}/complete`
  );
  return response.data;
};

export const getEarnedBadges = async (): Promise<EarnedBadge[]> => {
  const response = await api.get<{ badges: EarnedBadge[] }>("/quests/badges");
  return response.data.badges;
};

export const getQuestLeaderboard = async (): Promise<LeaderboardRow[]> => {
  const response = await api.get<{ leaderboard: LeaderboardRow[] }>(
    "/quests/leaderboard"
  );
  return response.data.leaderboard;
};
