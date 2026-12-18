import {
  authOpenApiPaths,
  authOpenApiSchemas,
} from "./features/auth/openapi";
import {
  profileOpenApiPaths,
  profileOpenApiSchemas,
} from "./features/profiles/openapi";
import {
  organizationOpenApiPaths,
  organizationOpenApiSchemas,
} from "./features/organizations/openapi";
import {
  announcementOpenApiPaths,
  announcementOpenApiSchemas,
} from "./features/announcements/openapi";
import {
  catalogOpenApiPaths,
  catalogOpenApiSchemas,
} from "./features/catalog/openapi";
import { administrationOpenApiPaths } from "./features/administration/openapi";
import { reportingOpenApiPaths as administrationReportingOpenApiPaths } from "./features/administration/reporting.openapi";
import { staffInvitationOpenApiPaths } from "./features/administration/staff-invitations.openapi";
import { outingOpenApiPaths } from "./features/outings/openapi";
import { reviewOpenApiPaths } from "./features/reviews/openapi";
import { memoryOpenApiPaths } from "./features/memories/openapi";
import { questOpenApiPaths } from "./features/quests/openapi";
import {
  moderationOpenApiPaths,
  moderationOpenApiSchemas,
} from "./features/moderation/openapi";
import {
  carpoolOpenApiPaths,
  carpoolOpenApiSchemas,
} from "./features/carpool/openapi";
import {
  reportingOpenApiPaths as outingReportingOpenApiPaths,
  reportingOpenApiSchemas,
} from "./features/reporting/openapi";

import { notificationFeedOpenApiPaths, notificationReadOpenApiPaths } from "./features/notifications/openapi";

export const openApiDocument = {
  openapi: "3.0.3",
  info: {
    title: "IRL Gathering API",
    version: "0.1.0",
    description: "IRL Gathering backend API",
  },
  paths: {
    "/health": {
      get: {
        summary: "Check whether the API is running",
        responses: {
          "200": { description: "API is running" },
        },
      },
    },
    "/api/db-health": {
      get: {
        summary: "Check the PostgreSQL connection",
        responses: {
          "200": { description: "Database is reachable" },
          "503": { description: "Database is unavailable" },
        },
      },
    },
    "/api/internal/reminders": {
      get: {
        summary: "Process due outing reminders (scheduler only)",
        security: [{ cronAuth: [] }],
        responses: {
          "200": { description: "Reminder scan completed" },
          "401": { description: "Scheduler secret is absent or invalid" },
          "500": { description: "Reminder scan failed" },
        },
      },
    },
    ...authOpenApiPaths,
    ...profileOpenApiPaths,
    ...organizationOpenApiPaths,
    ...announcementOpenApiPaths,
    ...catalogOpenApiPaths,
    ...outingOpenApiPaths,
    ...reviewOpenApiPaths,
    ...memoryOpenApiPaths,
    ...notificationReadOpenApiPaths,
    ...notificationFeedOpenApiPaths,
    ...questOpenApiPaths,
    ...administrationOpenApiPaths,
    ...administrationReportingOpenApiPaths,
    ...staffInvitationOpenApiPaths,
    ...moderationOpenApiPaths,
    ...carpoolOpenApiPaths,
    ...outingReportingOpenApiPaths,
  },
  components: {
    securitySchemes: {
      cookieAuth: {
        type: "apiKey",
        in: "cookie",
        name: "irlg_session",
      },
      cronAuth: {
        type: "http",
        scheme: "bearer",
        description: "Private scheduler credential",
      },
    },
    schemas: {
      ...authOpenApiSchemas,
      ...profileOpenApiSchemas,
      ...organizationOpenApiSchemas,
      ...announcementOpenApiSchemas,
      ...catalogOpenApiSchemas,
      ...moderationOpenApiSchemas,
      ...carpoolOpenApiSchemas,
      ...reportingOpenApiSchemas,
    },
  },
};
