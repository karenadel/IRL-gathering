import { Router } from "express";
import type { AuthContext } from "../auth/middleware";
import { requireAuth, requireRole, requireVerifiedEmail } from "../auth/middleware";
import {
  badgeInputFrom, completeQuest, createBadge, createQuest, listAdminQuests,
  listBadges, listEarnedBadges, listStudentQuests, questEnabledFrom, questIdFrom,
  questInputFrom, questLeaderboard, setQuestEnabled,
} from "./quests.service";

export const adminQuestsRouter = Router();
adminQuestsRouter.use(requireAuth, requireRole("administrator"), requireVerifiedEmail);

adminQuestsRouter.get("/quests", async (_request, response) => {
  response.json({ quests: await listAdminQuests() });
});

adminQuestsRouter.post("/quests", async (request, response) => {
  response.status(201).json(await createQuest(request.auth as AuthContext, questInputFrom(request.body)));
});

adminQuestsRouter.patch("/quests/:questId", async (request, response) => {
  response.json(await setQuestEnabled(questIdFrom(request.params.questId), questEnabledFrom(request.body)));
});

adminQuestsRouter.get("/badges", async (_request, response) => {
  response.json({ badges: await listBadges() });
});

adminQuestsRouter.post("/badges", async (request, response) => {
  response.status(201).json(await createBadge(request.auth as AuthContext, badgeInputFrom(request.body)));
});

export const questsRouter = Router();
questsRouter.use(requireAuth, requireRole("student"), requireVerifiedEmail);

questsRouter.get("/", async (request, response) => {
  response.json({ quests: await listStudentQuests(request.auth as AuthContext) });
});

questsRouter.get("/leaderboard", async (_request, response) => {
  response.json({ leaderboard: await questLeaderboard() });
});

questsRouter.get("/badges", async (request, response) => {
  response.json({ badges: await listEarnedBadges(request.auth as AuthContext) });
});

questsRouter.post("/:questId/complete", async (request, response) => {
  response.status(201).json(await completeQuest(request.auth as AuthContext, questIdFrom(request.params.questId)));
});
