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

const feedResponse = {
  "200": { description: "Latest 30 events, newest first. Empty list when there are none.", content: {
    "application/json": { schema: {
      type: "object", required: ["events"], properties: {
        events: { type: "array", items: {
          type: "object", required: ["id", "kind", "title", "occurredAt", "href"],
          properties: {
            id: { type: "string" }, kind: { type: "string" },
            title: { type: "string" }, occurredAt: { type: "string", format: "date-time" },
            href: { type: "string" }, decision: { type: "string" },
          },
        } },
      },
    } },
  } },
  "401": { description: "Not signed in" },
  "403": { description: "Wrong role, unverified email or unavailable account" },
};

export const notificationFeedOpenApiPaths = {
  "/api/notifications/student-sources": {
    get: {
      tags: ["Notifications"], summary: "Load my student notification sources in one request",
      description: "Verified student only. Returns invitations, quests, badges, memories, joins, carpool and cancellations as independent {status: fulfilled, value} or {status: rejected} results. Cancellations have stable IDs, actual cancellation dates, kind outing_cancelled or carpool_cancelled and href:null (no navigation). Only accepted participants/passengers receive cancellation notices. A whole-outing cancellation produces one outing notice instead of a duplicate ride notice. Failed sources do not discard successful ones. Read history is loaded separately from /api/notifications/read-state. Responses are not cached.",
      security: [{ cookieAuth: [] }],
      responses: { "200": { description: "Seven named source results" }, "401": { description: "Not signed in" }, "403": { description: "Verified student required" } },
    },
  },
  "/api/notifications/organizer": {
    get: {
      tags: ["Notifications"],
      summary: "My announcement moderation events",
      description: "Only the owning organizer sees decided reports targeting their announcements and announcements removed by someone else. No reporter identity or private report reason is exposed. Own announcement deletions are excluded. Read-only; no venue or announcement approval workflow.",
      security: [{ cookieAuth: [] }],
      responses: feedResponse,
    },
  },
  "/api/notifications/moderator": {
    get: {
      tags: ["Notifications"],
      summary: "My moderator decision and student venue events",
      description: "A verified moderator applicant can see their own approved/rejected application decision. Approved moderators also see new student-created venues. Venue creation is not an approval request or decision; other applicants never see venue entries.",
      security: [{ cookieAuth: [] }],
      responses: feedResponse,
    },
  },
};
