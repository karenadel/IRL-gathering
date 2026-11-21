export const openApiDocument = {
  openapi: "3.0.3",
  info: {
    title: "IRL Gathering API",
    version: "0.1.0",
    description: "Initial API health endpoints. Add feature routes here as they are built.",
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
  },
};
