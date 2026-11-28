import {
  authOpenApiPaths,
  authOpenApiSchemas,
} from "./features/auth/openapi";
import {
  profileOpenApiPaths,
  profileOpenApiSchemas,
} from "./features/profiles/openapi";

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
    },
  },
};
