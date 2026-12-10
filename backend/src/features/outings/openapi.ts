const errorResponse = (description: string) => ({
  description,
  content: {
    "application/json": {
      schema: { $ref: "#/components/schemas/ErrorResponse" },
    },
  },
});

// The existing outing module did not yet have Swagger entries. Document the
// student reads whose visibility is affected by a deleted host in this slice.
export const outingOpenApiPaths = {
  "/api/outings": {
    get: {
      tags: ["Outings"],
      summary: "Discover open upcoming outings",
      description: "Requires a verified student. Excludes outings hosted by deleted accounts; never includes precise venue details. Documentation scope: only deletion-affected reads are documented; image upload, hosted list, create, update, cancel and complete await their own contract entries.",
      security: [{ cookieAuth: [] }],
      parameters: [
        { in: "query", name: "page", schema: { type: "integer", minimum: 1, default: 1 } },
      ],
      responses: {
        "200": {
          description: "Outings and pagination; deleted hosts are excluded",
          content: { "application/json": { schema: { type: "object", required: ["outings", "pagination"], properties: {
            outings: { type: "array", items: { type: "object" } },
            pagination: { type: "object" },
          } } } },
        },
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Verified student required"),
      },
    },
  },
  "/api/outings/recommended": {
    get: {
      tags: ["Outings"],
      summary: "Recommend upcoming outings using selected interests",
      description: "Requires a verified student. Excludes deleted hosts and the current student's own outings. Documentation scope: only deletion-affected reads are documented here.",
      security: [{ cookieAuth: [] }],
      responses: {
        "200": {
          description: "Recommendations and pagination",
          content: { "application/json": { schema: { type: "object", required: ["recommendations", "pagination"], properties: {
            recommendations: { type: "array", items: { type: "object" } },
            pagination: { type: "object" },
          } } } },
        },
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Verified student required"),
      },
    },
  },
  "/api/outings/{outingId}": {
    get: {
      tags: ["Outings"],
      summary: "View one accessible outing",
      description: "Requires a verified student. Deleted hosts' outings are unavailable even by ID; history remains stored for staff. Documentation scope: only deletion-affected reads are documented here.",
      security: [{ cookieAuth: [] }],
      parameters: [{ in: "path", name: "outingId", required: true, schema: { type: "integer", minimum: 1 } }],
      responses: {
        "200": {
          description: "Outing details (venue address only for host/approved participant)",
          content: { "application/json": { schema: { type: "object" } } },
        },
        "400": errorResponse("Invalid outing ID"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Verified student required"),
        "404": errorResponse("Outing not found or unavailable"),
      },
    },
  },
  "/api/outings/{outingId}/participation": {
    post: {
      tags: ["Outings"],
      summary: "Request to join an outing",
      description: "Requires a verified student and an open future outing. An outing hosted by a deleted account is unavailable even by direct ID; no participation request is created. Eligibility and block rules also apply.",
      security: [{ cookieAuth: [] }],
      parameters: [{ in: "path", name: "outingId", required: true, schema: { type: "integer", minimum: 1 } }],
      responses: {
        "201": { description: "Pending participation request created (or a rejected request reapplied)" },
        "400": errorResponse("Invalid outing ID"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Verified student or outing eligibility required"),
        "404": errorResponse("Outing not found or unavailable"),
        "409": errorResponse("Outing not open, has started, or request already exists"),
      },
    },
  },
} as const;
