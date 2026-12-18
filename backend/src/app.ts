import express from "express";
import path from "node:path";
import { notificationReadsRouter } from "./features/notifications/notification-reads.routes";
import { notificationFeedRouter } from "./features/notifications/event-feed.routes";
import swaggerUi from "swagger-ui-express";
import { env } from "./config/env";
import { prisma } from "./config/prisma";
import { administrationRouter } from "./features/administration/moderator-requests.routes";
import { adminAccountsRouter } from "./features/administration/accounts.routes";
import { adminVenuesRouter } from "./features/administration/venues.routes";
import { adminInterestsRouter } from "./features/administration/interests.routes";
import { adminReportingRouter } from "./features/administration/reporting.routes";
import { adminStaffInvitationsRouter, staffInvitationsRouter } from "./features/administration/staff-invitations.routes";
import { adminStaffSignupRouter, staffSignupRouter } from "./features/administration/staff-signup.routes";
import { authRouter } from "./features/auth/routes";
import { interestsRouter } from "./features/catalog/interests.routes";
import { organizationsRouter } from "./features/organizations/organization.routes";
import { profileRouter } from "./features/profiles/interests.routes";
import { errorHandler, notFoundHandler } from "./middleware/error.middleware";
import { AppError } from "./shared/errors";
import { openApiDocument } from "./openapi";
import { venuesRouter } from "./features/catalog/venues.routes";
import { outingsRouter } from "./features/outings/outings.routes";
import { blocksRouter } from "./features/moderation/blocks.routes";
import { reportsRouter, reportModerationRouter } from "./features/moderation/reports.routes";
import { moderatorVenuesRouter } from "./features/moderation/venues.routes";
import { moderatorAnnouncementsRouter } from "./features/moderation/announcements.routes";
import { moderatorOutingsRouter } from "./features/moderation/outings.routes";
import { accountRestrictionsRouter } from "./features/moderation/account-restrictions.routes";
import { organizerAnnouncementsRouter } from "./features/announcements/announcement.routes";
import { savedAnnouncementsRouter } from "./features/announcements/saved-announcement.routes";
import { participationRouter } from "./features/participation/participation.routes";
import { savedOutingsRouter } from "./features/saved-outings/saved-outings.routes";
import { reviewsRouter } from "./features/reviews/reviews.routes";
import { memoriesRouter } from "./features/memories/memories.routes";
import { adminQuestsRouter, questsRouter } from "./features/quests/quests.routes";
import { carpoolRouter, myCarpoolsRouter } from "./features/carpool/carpool.routes";
import { reportingRouter } from "./features/reporting/reporting.routes";
import { processOutingReminders } from "./features/saved-outings/reminder.scheduler";
export const app = express();
app.set("trust proxy", 1);

app.use(express.json());
// Cookie authentication is intended for same-origin requests (including the
// Vite proxy). A browser-supplied Origin must be explicitly trusted for writes.
app.use("/api", (request, _response, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(request.method)) {
    next();
    return;
  }
  const origin = request.headers.origin;
  const host = request.headers.host;
  const sameOrigin = host && origin === `${request.protocol}://${host}`;
  if (origin && !sameOrigin && !env.allowedOrigins.includes(origin)) {
    next(
      new AppError(403, "ORIGIN_FORBIDDEN", "Request origin is not allowed"),
    );
    return;
  }
  // Browsers send Origin on state-changing requests. Tests and CLI clients
  // without one must use the bearer-free login/signup or supply a trusted Origin.
  if (!origin && request.headers.cookie) {
    next(new AppError(403, "ORIGIN_REQUIRED", "Request origin is required"));
    return;
  }
  next();
});
if (process.env.VERCEL) {
  // Vercel's Express runtime ignores the static files used by Swagger UI.
  app.get("/api/docs", (_request, response) => response.json(openApiDocument));
} else {
  app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(openApiDocument));
}

app.get("/health", (_request, response) => {
  response.status(200).json({ status: "ok" });
});

app.get("/api/db-health", async (_request, response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    response.status(200).json({ status: "database-ok" });
  } catch (error) {
    console.error("Database health check failed", error);
    response.status(503).json({ status: "database-unavailable" });
  }
});

app.get("/api/internal/reminders", async (request, response, next) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.authorization !== `Bearer ${secret}`) {
    response.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Unauthorized" } });
    return;
  }
  try {
    await processOutingReminders();
    response.status(200).json({ status: "ok" });
  } catch (error) {
    next(error);
  }
});

app.use("/api/auth", authRouter);
app.use("/api/interests", interestsRouter);
app.use("/api/profile", profileRouter);
app.use("/api/organizations", organizationsRouter);
app.use("/api/admin/venues", adminVenuesRouter);
app.use("/api/admin/interests", adminInterestsRouter);
app.use("/api/admin", adminReportingRouter);
app.use("/api/admin", adminQuestsRouter);
app.use("/api/admin", adminStaffInvitationsRouter);
app.use("/api/admin", adminStaffSignupRouter);
app.use("/api/admin", adminAccountsRouter);
app.use("/api/admin", administrationRouter);
app.use("/api/admin", reportingRouter);
app.use("/api/venues", venuesRouter);
// Static F06 routes must be registered before the generic /:outingId route.
app.use("/api/outings", savedOutingsRouter);
app.use("/api/outings", carpoolRouter);
app.use("/api/carpools", myCarpoolsRouter);
app.use("/api/outings", outingsRouter);
app.use("/api/outings", participationRouter);
app.use("/api/outings", reviewsRouter);
app.use("/api/outings", memoriesRouter);
app.use("/api/blocks", blocksRouter);
app.use("/api/reports", reportsRouter);
app.use("/api/moderation/reports", reportModerationRouter);
app.use("/api/moderation/venues", moderatorVenuesRouter);
app.use("/api/moderation/announcements", moderatorAnnouncementsRouter);
app.use("/api/moderation/outings", moderatorOutingsRouter);
app.use("/api/moderation", accountRestrictionsRouter);
app.use("/api/organizer/announcements", organizerAnnouncementsRouter);
app.use("/api/announcements", savedAnnouncementsRouter);
app.use("/api/quests", questsRouter);
app.use("/api/staff-invitations", staffInvitationsRouter);
app.use("/api/staff-signup", staffSignupRouter);

app.use("/api/notifications", notificationReadsRouter);
app.use("/api/notifications", notificationFeedRouter);
if (env.isProduction && !process.env.VERCEL) {
  // Keep the React app and cookie-authenticated API on one origin in deployment.
  const frontendDist = path.resolve(__dirname, "../../../frontend/dist");
  app.use(express.static(frontendDist));
  app.use((request, response, next) => {
    if (request.method !== "GET" || request.path.startsWith("/api")) {
      next();
      return;
    }
    response.sendFile(path.join(frontendDist, "index.html"), (error) => {
      if (error) next(error);
    });
  });
}
app.use(notFoundHandler);
app.use(errorHandler);
export default app;
