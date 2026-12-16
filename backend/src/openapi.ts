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
import { outingOpenApiPaths } from "./features/outings/openapi";
import {
  moderationOpenApiPaths,
  moderationOpenApiSchemas,
} from "./features/moderation/openapi";
import {
  carpoolOpenApiPaths,
  carpoolOpenApiSchemas,
} from "./features/carpool/openapi";
import {
  reportingOpenApiPaths,
  reportingOpenApiSchemas,
} from "./features/reporting/openapi";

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
    ...authOpenApiPaths,
    ...profileOpenApiPaths,
    ...organizationOpenApiPaths,
    ...announcementOpenApiPaths,
    ...catalogOpenApiPaths,
    ...outingOpenApiPaths,
    ...administrationOpenApiPaths,
    ...moderationOpenApiPaths,
    ...carpoolOpenApiPaths,
    ...reportingOpenApiPaths,
  },
  components: {
    securitySchemes: {
      cookieAuth: {
        type: "apiKey",
        in: "cookie",
        name: "irlg_session",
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
