import { Router } from "express";
import { requireAuth, requireRole, requireVerifiedEmail, type AuthContext } from "../auth/middleware";
import { moderatorEvents, organizerEvents } from "./event-feed.service";
import { studentNotificationSources } from "./student-sources.service";

export const notificationFeedRouter = Router();
notificationFeedRouter.use(requireAuth, requireVerifiedEmail);
notificationFeedRouter.use((_request, response, next) => {
  response.setHeader("Cache-Control", "no-store");
  next();
});

notificationFeedRouter.get("/student-sources", requireRole("student"), async (request, response) => {
  response.json(await studentNotificationSources(request.auth as AuthContext));
});

notificationFeedRouter.get("/organizer", requireRole("organizer"), async (request, response) => {
  const organizerId = (request.auth as AuthContext).user.userId;
  response.json(await organizerEvents(organizerId));
});

notificationFeedRouter.get("/moderator", requireRole("moderator"), async (request, response) => {
  const auth = request.auth as AuthContext;
  response.json(await moderatorEvents(
    auth.user.userId,
    auth.user.moderator?.approvalStatus === "approved",
  ));
});
