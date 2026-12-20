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
  "/api/outings/public/heatmap": {
    get: {
      tags: ["Outings"],
      summary: "Created outing counts by mapped Egyptian neighborhood or area",
      description: "Public aggregate for the landing map. Created outings in any status count, except removed outings and outings from deleted hosts. Locations come from recognizable venue general areas; ambiguous or missing areas are reported as unmapped, never guessed. No venue or user identifiers are returned.",
      responses: {
        "200": { description: "Mapped areas and counts", content: { "application/json": { schema: {
          type: "object", properties: {
            areas: { type: "array", items: { type: "object", properties: {
              id: { type: "string" }, name: { type: "string" },
              latitude: { type: "number" }, longitude: { type: "number" }, count: { type: "integer" },
            } } },
            mappedCount: { type: "integer" }, unmappedCount: { type: "integer" },
          },
        } } } },
      },
    },
  },
  "/api/outings/saved": {
    get: {
      tags: ["Outings"],
      summary: "List the student's saved outings",
      description: "Requires a verified student. scope=upcoming (Upcoming & Open) includes all open outings, including those already started or ended awaiting completion. scope=past includes completed and cancelled outings. scope=reminders includes enabled reminders for future, non-cancelled outings. Saved rows remain stored, but outings hidden by deleted hosts, blocks or audience restrictions are excluded.",
      security: [{ cookieAuth: [] }],
      parameters: [{ in: "query", name: "scope", schema: { type: "string", enum: ["upcoming", "past", "reminders"] } }],
      responses: {
        "200": { description: "Visible saved outings and pagination" },
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Verified student required"),
      },
    },
  },
  "/api/outings/participating": {
    get: {
      tags: ["Outings"],
      summary: "List the student's open participations",
      description: "Requires a verified student. Pending and accepted requests remain visible while the outing is open, regardless of start/end time. Completed outings with accepted participation appear in History; cancelled outings and pending/rejected requests do not enter History. Outings hidden by deleted hosts, blocks or audience restrictions are excluded, while historical participation rows remain stored.",
      security: [{ cookieAuth: [] }],
      responses: {
        "200": { description: "Visible participating outings and pagination" },
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Verified student required"),
      },
    },
  },
  "/api/outings/history": {
    get: {
      tags: ["Outings"],
      summary: "List the student's completed outing history",
      description: "Requires a verified student. Outings hidden by deleted hosts, blocks or audience restrictions are excluded from ordinary history.",
      security: [{ cookieAuth: [] }],
      responses: {
        "200": { description: "Visible completed outings and pagination" },
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Verified student required"),
      },
    },
  },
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
      description: "Requires a verified student. Deleted hosts' outings are unavailable even by ID; history remains stored for staff. Accepted participants with deleted accounts remain in counts, but appear as 'Deleted account' without an ID. Documentation scope: only deletion-affected reads are documented here.",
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
    get: {
      tags: ["Outings"],
      summary: "Read the student's own participation",
      description: "Requires a verified student. Participation on an outing whose host was deleted is unavailable, including previously granted mutual contact.",
      security: [{ cookieAuth: [] }],
      parameters: [{ in: "path", name: "outingId", required: true, schema: { type: "integer", minimum: 1 } }],
      responses: {
        "200": { description: "Own participation and mutually consented host contact" },
        "400": errorResponse("Invalid outing ID"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Verified student required"),
        "404": errorResponse("Participation not found or outing unavailable"),
      },
    },
    delete: {
      tags: ["Outings"],
      summary: "Withdraw a pending or accepted participation",
      description: "Requires a verified student. Hidden outings hosted by deleted accounts cannot be interacted with; historical participation is retained.",
      security: [{ cookieAuth: [] }],
      parameters: [{ in: "path", name: "outingId", required: true, schema: { type: "integer", minimum: 1 } }],
      responses: {
        "204": { description: "Participation withdrawn" },
        "400": errorResponse("Invalid outing ID"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Verified student required"),
        "404": errorResponse("Participation not found or outing unavailable"),
        "409": errorResponse("Participation state or outing time conflict"),
      },
    },
  },
  "/api/outings/{outingId}/participation/contact-consent": {
    patch: {
      tags: ["Outings"],
      summary: "Set the student's contact consent",
      description: "Requires a verified accepted participant. Consent cannot reveal contact or be changed for an outing whose host was deleted.",
      security: [{ cookieAuth: [] }],
      parameters: [{ in: "path", name: "outingId", required: true, schema: { type: "integer", minimum: 1 } }],
      requestBody: {
        required: true,
        content: { "application/json": { schema: { type: "object", required: ["consent"], properties: { consent: { type: "boolean" } } } } },
      },
      responses: {
        "200": { description: "Own consent and mutually consented host contact" },
        "400": errorResponse("Invalid outing ID or consent"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Verified student required"),
        "404": errorResponse("Participation not found or outing unavailable"),
        "409": errorResponse("Participant is not accepted"),
      },
    },
  },
  "/api/outings/participation/notifications": {
    get: {
      tags: ["Participation"], summary: "Incoming join requests and decisions on my own requests",
      description: "Up to 100 pending requests for my hosted upcoming outings and 100 accepted/rejected decisions on my own requests, newest first. Kinds: join_request, join_accepted, join_rejected. Decisions include their actual decision time and link to outing detail. Historical decisions without a known timestamp are excluded. Reapplying clears the old decision; a new decision gets a new notification ID. Existing participation state in outing detail is unchanged. Only accessible, non-removed outings are returned for student decisions.",
      security: [{ cookieAuth: [] }],
      responses: { "200": { description: "Object containing notifications array" }, "401": { description: "Authentication required" }, "403": { description: "Verified student required" } },
    },
  },
  "/api/outings/{outingId}/participation/requests": {
    get: {
      tags: ["Outings"],
      summary: "List the host's participation requests",
      description: "Only the verified host. Deleted participants stay in history as 'Deleted account', with null student ID, academic year, gender and contact; the existing request remains stored.",
      security: [{ cookieAuth: [] }],
      parameters: [{ in: "path", name: "outingId", required: true, schema: { type: "integer", minimum: 1 } }],
      responses: {
        "200": { description: "Host's request list with deleted participants masked" },
        "400": errorResponse("Invalid outing ID or status"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Verified host required"),
        "404": errorResponse("Outing not found"),
      },
    },
  },
  "/api/outings/{outingId}/participation/{studentId}/contact-consent": {
    patch: {
      tags: ["Outings"],
      summary: "Set the host's contact consent for an accepted participant",
      description: "Only the verified host. Deleted participants cannot receive new contact-consent changes; their contact is not returned.",
      security: [{ cookieAuth: [] }],
      parameters: [
        { in: "path", name: "outingId", required: true, schema: { type: "integer", minimum: 1 } },
        { in: "path", name: "studentId", required: true, schema: { type: "integer", minimum: 1 } },
      ],
      requestBody: {
        required: true,
        content: { "application/json": { schema: { type: "object", required: ["consent"], properties: { consent: { type: "boolean" } } } } },
      },
      responses: {
        "200": { description: "Host consent and mutually consented participant contact" },
        "400": errorResponse("Invalid outing/student ID or consent"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Verified host required"),
        "404": errorResponse("Participation not found"),
        "409": errorResponse("Participant is not accepted"),
      },
    },
  },
} as const;
