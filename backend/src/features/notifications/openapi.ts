const state = {
  type: "object",
  properties: {
    userId: { type: "string" }, serverNow: { type: "number", description: "Server time in Unix milliseconds" },
    read: { type: "object", additionalProperties: { type: "number" }, description: "Notification ID to first-read Unix milliseconds. Hide five minutes after first read; never reset the timestamp." },
  },
};
export const notificationReadOpenApiPaths = {
  "/api/notifications/read-state": {
    get: {
      tags: ["Notifications"], summary: "Get my permanent notification read history",
      security: [{ cookieAuth: [] }],
      responses: { "200": { description: "My read history across browsers/devices", content: { "application/json": { schema: state } } }, "401": { description: "Not signed in" }, "403": { description: "Account unavailable or unverified" } },
    },
    patch: {
      tags: ["Notifications"], summary: "Record first reads or import browser history",
      description: "All roles. Records belong to the authenticated user only. Duplicate/concurrent reads keep the earliest time; timestamps never move forward. New event IDs remain independent. Badge IDs are normalized to badge:<id>.",
      security: [{ cookieAuth: [] }],
      requestBody: { required: true, content: { "application/json": { schema: {
        type: "object", required: ["userId", "notifications"], additionalProperties: false,
        properties: { userId: { type: "string" }, notifications: { type: "array", minItems: 1, maxItems: 200, items: {
          type: "object", required: ["id"], additionalProperties: false,
          properties: { id: { type: "string", minLength: 1, maxLength: 255 }, readAt: { type: "number", minimum: 0 } },
        } } },
      } } } },
      responses: { "200": { description: "Stored first-read times for the supplied IDs", content: { "application/json": { schema: state } } }, "400": { description: "Invalid input" }, "401": { description: "Not signed in" }, "403": { description: "Account unavailable or unverified" }, "409": { description: "The signed-in account changed" } },
    },
  },
};
