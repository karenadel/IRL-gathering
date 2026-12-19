import { Router } from "express";
import type { AuthContext } from "../auth/middleware";
import { requireAuth, requireRole, requireVerifiedEmail } from "../auth/middleware";
import { outingIdFrom } from "../outings/outings.validation";
import { addComment, commentInputFrom, createMemory, listMemories, listMemoryNotifications, memoryInputFrom, positiveId, removeOwnComment, removeOwnMemory, setReaction, updateOwnComment, updateOwnMemory } from "./memories.service";

export const memoriesRouter = Router();
memoriesRouter.use(requireAuth, requireRole("student"), requireVerifiedEmail);

memoriesRouter.get("/memories/notifications", async (request, response) => {
  response.json({ notifications: await listMemoryNotifications(request.auth as AuthContext) });
});

memoriesRouter.get("/:outingId/memories", async (request, response) => {
  response.json({ memories: await listMemories(request.auth as AuthContext, outingIdFrom(request.params.outingId)) });
});

memoriesRouter.post("/:outingId/memories", async (request, response) => {
  const row = await createMemory(request.auth as AuthContext, outingIdFrom(request.params.outingId), memoryInputFrom(request.body));
  response.status(201).json(row);
});

memoriesRouter.patch("/:outingId/memories/:memoryId", async (request, response) => {
  response.json(await updateOwnMemory(
    request.auth as AuthContext,
    outingIdFrom(request.params.outingId),
    positiveId(request.params.memoryId),
    memoryInputFrom(request.body),
  ));
});

memoriesRouter.post("/:outingId/memories/:memoryId/comments", async (request, response) => {
  response.status(201).json(await addComment(request.auth as AuthContext,
    outingIdFrom(request.params.outingId), positiveId(request.params.memoryId), commentInputFrom(request.body)));
});

memoriesRouter.patch("/:outingId/memories/:memoryId/comments/:commentId", async (request, response) => {
  response.json(await updateOwnComment(request.auth as AuthContext,
    outingIdFrom(request.params.outingId), positiveId(request.params.memoryId),
    positiveId(request.params.commentId), commentInputFrom(request.body)));
});

memoriesRouter.delete("/:outingId/memories/:memoryId", async (request, response) => {
  await removeOwnMemory(request.auth as AuthContext,
    outingIdFrom(request.params.outingId), positiveId(request.params.memoryId));
  response.status(204).send();
});

memoriesRouter.delete("/:outingId/memories/:memoryId/comments/:commentId", async (request, response) => {
  await removeOwnComment(request.auth as AuthContext,
    outingIdFrom(request.params.outingId), positiveId(request.params.memoryId),
    positiveId(request.params.commentId));
  response.status(204).send();
});

memoriesRouter.put("/:outingId/memories/:memoryId/reaction", async (request, response) => {
  response.json(await setReaction(request.auth as AuthContext,
    outingIdFrom(request.params.outingId), positiveId(request.params.memoryId), true));
});

memoriesRouter.delete("/:outingId/memories/:memoryId/reaction", async (request, response) => {
  response.json(await setReaction(request.auth as AuthContext,
    outingIdFrom(request.params.outingId), positiveId(request.params.memoryId), false));
});
