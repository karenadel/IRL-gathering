import { Router } from "express";
import { requireAuth, requireVerifiedEmail, type AuthContext } from "../auth/middleware";
import { notificationReadsFrom } from "./notification-reads.validation";
import { getNotificationReads, setNotificationReads } from "./notification-reads.service";

export const notificationReadsRouter = Router();
notificationReadsRouter.use(requireAuth, requireVerifiedEmail);
notificationReadsRouter.use((_request, response, next) => { response.setHeader("Cache-Control", "no-store"); next(); });
notificationReadsRouter.get("/read-state", async (request, response) => {
  response.json(await getNotificationReads((request.auth as AuthContext).user.userId));
});
notificationReadsRouter.patch("/read-state", async (request, response) => {
  const userId = (request.auth as AuthContext).user.userId;
  response.json(await setNotificationReads(userId, notificationReadsFrom(request.body, userId)));
});
