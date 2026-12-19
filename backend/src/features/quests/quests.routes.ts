import { Router } from "express";
import type { AuthContext } from "../auth/middleware";
import { requireAuth, requireRole, requireVerifiedEmail } from "../auth/middleware";
import {
  badgeIdFrom, badgeInputFrom, badgeUpdateInputFrom, completeQuest, createBadge,
  createQuest, deleteBadge, deleteQuest, listAdminQuests, listBadges,
  listEarnedBadges, listStudentQuests, questEnabledFrom, questIdFrom,
  questInputFrom, questLeaderboard, questUpdateInputFrom, setQuestEnabled,
  updateBadge, updateQuest,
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
  const questId = questIdFrom(request.params.questId);
  const body: unknown = request.body;
  const isToggleOnly =
    Boolean(body) &&
    typeof body === "object" &&
    !Array.isArray(body) &&
    Object.keys(body as Record<string, unknown>).length === 1 &&
    Object.prototype.hasOwnProperty.call(body, "isEnabled");
  if (isToggleOnly) {
    response.json(await setQuestEnabled(questId, questEnabledFrom(body)));
    return;
  }
  response.json(await updateQuest(questId, questUpdateInputFrom(body)));
});

adminQuestsRouter.delete("/quests/:questId", async (request, response) => {
  await deleteQuest(questIdFrom(request.params.questId));
  response.status(204).send();
});

adminQuestsRouter.get("/badges", async (_request, response) => {
  response.json({ badges: await listBadges() });
});

adminQuestsRouter.post("/badges", async (request, response) => {
  response.status(201).json(await createBadge(request.auth as AuthContext, badgeInputFrom(request.body)));
});

adminQuestsRouter.patch("/badges/:badgeId", async (request, response) => {
  const badge = await updateBadge(badgeIdFrom(request.params.badgeId), badgeUpdateInputFrom(request.body));
  response.json({ badge });
});

adminQuestsRouter.delete("/badges/:badgeId", async (request, response) => {
  await deleteBadge(badgeIdFrom(request.params.badgeId));
  response.status(204).send();
});

export const questsRouter = Router();
questsRouter.use(requireAuth, requireRole("student"), requireVerifiedEmail);

questsRouter.get("/", async (request, response) => {
  response.json(await listStudentQuests(request.auth as AuthContext));
});

questsRouter.get("/leaderboard", async (request, response) => {
  response.json(await questLeaderboard(request.auth as AuthContext));
});

questsRouter.get("/badges", async (request, response) => {
  response.json({ badges: await listEarnedBadges(request.auth as AuthContext) });
});

questsRouter.post("/:questId/complete", async (request, response) => {
  response.status(201).json(await completeQuest(request.auth as AuthContext, questIdFrom(request.params.questId)));
});
