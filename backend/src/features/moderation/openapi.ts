const jsonContent = (schema: object) => ({
  content: { "application/json": { schema } },
});

const errorResponse = (description: string) => ({
  description,
  ...jsonContent({ $ref: "#/components/schemas/ErrorResponse" }),
});

export const moderationOpenApiSchemas = {
  Report: {
    type: "object",
    required: ["id", "submittedByStudentId", "targetType", "targetId", "severity", "reason", "submittedAt", "decisionType", "decisionReason", "decidedByModeratorId", "decidedAt"],
    properties: {
      id: { type: "string" },
      submittedByStudentId: { type: "string" },
      targetType: { type: "string", enum: ["user", "outing", "announcement"] },
      targetId: { type: "string" },
      severity: { type: "string", enum: ["low", "medium", "high"] },
      reason: { type: "string" },
      submittedAt: { type: "string", format: "date-time" },
      decisionType: { type: "string", enum: ["dismissed", "resolved"], nullable: true },
      decisionReason: { type: "string", nullable: true },
      decidedByModeratorId: { type: "string", nullable: true },
      decidedAt: { type: "string", format: "date-time", nullable: true },
      status: { type: "string", enum: ["open", "resolved"] },
      reporter: {
        type: "object",
        properties: {
          id: { type: "string" },
          fullName: { type: "string" },
          email: { type: "string", format: "email" },
        },
      },
      target: {
        type: "object",
        properties: {
          id: { type: "string" },
          label: { type: "string" },
        },
      },
    },
  },
  AccountSanction: {
    type: "object",
    required: [
      "id",
      "receivedByUserId",
      "issuedByUserId",
      "revokedByUserId",
      "reportId",
      "type",
      "reason",
      "issuedAt",
      "expiresAt",
      "revokedAt",
    ],
    properties: {
      id: { type: "string" },
      receivedByUserId: { type: "string" },
      receivedByName: { type: "string", description: "Display name of the sanctioned user" },
      issuedByUserId: { type: "string" },
      issuedByName: { type: "string", description: "Display name of the issuer" },
      revokedByUserId: { type: "string", nullable: true },
      revokedByName: { type: "string", nullable: true },
      reportId: { type: "string", nullable: true },
      reportReason: { type: "string", nullable: true },
      reportSeverity: { type: "string", nullable: true },
      type: {
        type: "string",
        enum: ["warning", "suspension", "ban"],
      },
      reason: { type: "string" },
      issuedAt: { type: "string", format: "date-time" },
      expiresAt: { type: "string", format: "date-time", nullable: true },
      revokedAt: { type: "string", format: "date-time", nullable: true },
    },
  },
  BlockList: {
    type: "object",
    required: ["blocks"],
    properties: {
      blocks: {
        type: "array",
        items: {
          type: "object",
          required: ["user", "blockedAt"],
          properties: {
            user: {
              type: "object",
              required: ["id", "fullName", "role"],
              properties: {
                id: { type: "string" },
                fullName: { type: "string", description: "'Deleted account' for a deleted user" },
                role: { type: "string", nullable: true, enum: ["student", "organizer", "moderator", "administrator", null] },
              },
            },
            blockedAt: { type: "string", format: "date-time" },
          },
        },
      },
    },
  },
} as const;

export const moderationOpenApiPaths = {
  "/api/moderation/venues": {
    get: {
      tags: ["Moderation"],
      summary: "List venues for moderator inspection",
      description: "Approved moderators may search the read-only catalog and filter student-suggested versus official venues. Exact addresses are included for moderation.",
      security: [{ cookieAuth: [] }],
      parameters: [
        { in: "query", name: "source", schema: { type: "string", enum: ["student", "admin", "all"], default: "all" } },
        { in: "query", name: "search", schema: { type: "string", maxLength: 150 } },
        { in: "query", name: "page", schema: { type: "integer", minimum: 1, default: 1 } },
      ],
      responses: {
        "200": { description: "Paginated venue catalog" },
        "400": errorResponse("Invalid filter"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Approved verified moderator or administrator required"),
      },
    },
  },
  "/api/moderation/announcements": {
    get: {
      tags: ["Moderation"],
      summary: "List announcements for moderator or administrator inspection",
      security: [{ cookieAuth: [] }],
      parameters: [
        { in: "query", name: "state", schema: { type: "string", enum: ["draft", "published", "closed", "withdrawn", "removed", "all"], default: "all" } },
        { in: "query", name: "search", schema: { type: "string", maxLength: 150 } },
        { in: "query", name: "category", schema: { type: "string", maxLength: 80 } },
        { in: "query", name: "organizationId", schema: { type: "integer", minimum: 1 } },
        { in: "query", name: "page", schema: { type: "integer", minimum: 1, default: 1 } },
      ],
      responses: {
        "200": { description: "Paginated announcement catalog" },
        "400": errorResponse("Invalid filter"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Approved verified moderator or administrator required"),
      },
    },
  },
  "/api/moderation/announcements/{announcementId}": {
    get: {
      tags: ["Moderation"],
      summary: "Get announcement moderation details",
      security: [{ cookieAuth: [] }],
      parameters: [{ in: "path", name: "announcementId", required: true, schema: { type: "integer", minimum: 1 } }],
      responses: {
        "200": { description: "Announcement, organizer, organization and moderation counts" },
        "400": errorResponse("Invalid announcement ID"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Approved verified moderator or administrator required"),
        "404": errorResponse("Announcement not found"),
      },
    },
  },
  "/api/moderation/outings": {
    get: {
      tags: ["Moderation"],
      summary: "List outings for moderation",
      security: [{ cookieAuth: [] }],
      parameters: [
        { in: "query", name: "status", schema: { type: "string", enum: ["open", "cancelled", "completed", "removed", "all"], default: "all" } },
        { in: "query", name: "search", schema: { type: "string", maxLength: 150 } },
        { in: "query", name: "venueId", schema: { type: "integer", minimum: 1 } },
        { in: "query", name: "interestId", schema: { type: "integer", minimum: 1 } },
        { in: "query", name: "from", schema: { type: "string", format: "date" } },
        { in: "query", name: "to", schema: { type: "string", format: "date" } },
        { in: "query", name: "page", schema: { type: "integer", minimum: 1, default: 1 } },
      ],
      responses: {
        "200": { description: "Paginated outing moderation catalog" },
        "400": errorResponse("Invalid filter"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Approved verified moderator or administrator required"),
      },
    },
  },
  "/api/moderation/outings/{outingId}": {
    get: {
      tags: ["Moderation"],
      summary: "Get outing moderation details",
      security: [{ cookieAuth: [] }],
      parameters: [{ in: "path", name: "outingId", required: true, schema: { type: "integer", minimum: 1 } }],
      responses: {
        "200": { description: "Outing details and removal audit" },
        "404": errorResponse("Outing not found"),
      },
    },
  },
  "/api/moderation/outings/{outingId}/remove": {
    post: {
      tags: ["Moderation"],
      summary: "Remove an outing before it starts",
      security: [{ cookieAuth: [] }],
      parameters: [{ in: "path", name: "outingId", required: true, schema: { type: "integer", minimum: 1 } }],
      requestBody: { required: true, ...jsonContent({ type: "object", additionalProperties: false, required: ["reason"], properties: { reason: { type: "string", minLength: 1, maxLength: 2000 } } }) },
      responses: {
        "204": { description: "Outing removed from discovery and new joins" },
        "409": errorResponse("Outing started or is already removed"),
      },
    },
  },
  "/api/moderation/outings/{outingId}/restore": {
    post: {
      tags: ["Moderation"],
      summary: "Restore a removed outing before it starts",
      security: [{ cookieAuth: [] }],
      parameters: [{ in: "path", name: "outingId", required: true, schema: { type: "integer", minimum: 1 } }],
      responses: {
        "204": { description: "Outing restored" },
        "409": errorResponse("Outing started or is not removed"),
      },
    },
  },
  "/api/moderation/reports": {
    get: {
      tags: ["Moderation"],
      summary: "List reports for approved moderators or administrators",
      description: "Defaults to pending, 20 per page. Administrators see retained history; moderators cannot list reports from deleted submitters or about deleted targets/hidden posts. Rows include reporter identity and a target label.",
      security: [{ cookieAuth: [] }],
      parameters: [
        { in: "query", name: "status", schema: { type: "string", enum: ["pending", "decided", "all"], default: "pending" } },
        { in: "query", name: "targetType", schema: { type: "string", enum: ["user", "outing", "announcement", "all"], default: "all" } },
        { in: "query", name: "severity", schema: { type: "string", enum: ["low", "medium", "high", "all"], default: "all" } },
        { in: "query", name: "from", schema: { type: "string", format: "date" } },
        { in: "query", name: "to", schema: { type: "string", format: "date" } },
        { in: "query", name: "search", schema: { type: "string", maxLength: 150 } },
        { in: "query", name: "page", schema: { type: "integer", minimum: 1, default: 1 } },
      ],
      responses: {
        "200": {
          description: "Paginated report queue",
          ...jsonContent({
            type: "object", required: ["reports", "page", "total", "hasMore"],
            properties: {
              reports: { type: "array", items: { $ref: "#/components/schemas/Report" } },
              page: { type: "integer" }, total: { type: "integer" }, hasMore: { type: "boolean" },
            },
          }),
        },
        "400": errorResponse("Invalid filter"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Approved moderator or administrator required"),
      },
    },
  },
  "/api/moderation/reports/{reportId}": {
    get: {
      tags: ["Moderation"],
      summary: "Get full report details",
      description: "Returns reporter identity, target-specific details, the deciding moderator or administrator and linked sanctions.",
      security: [{ cookieAuth: [] }],
      parameters: [{ in: "path", name: "reportId", required: true, schema: { type: "integer", minimum: 1 } }],
      responses: {
        "200": { description: "Full report details" },
        "400": errorResponse("Invalid report ID"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Approved moderator or administrator required"),
        "404": errorResponse("Report not found or hidden from moderator"),
      },
    },
  },
  "/api/moderation/reports/{reportId}/decision": {
    patch: {
      tags: ["Moderation"],
      summary: "Record one moderation decision",
      description: "Approved, verified moderators and administrators may dismiss or resolve an undecided report once; administrators may also decide reports hidden from the moderator queue. This records the decision only; it does not remove content or issue a sanction (those are separate slices).",
      security: [{ cookieAuth: [] }],
      parameters: [{ in: "path", name: "reportId", required: true, schema: { type: "integer", minimum: 1 } }],
      requestBody: {
        required: true,
        ...jsonContent({
          type: "object", additionalProperties: false, required: ["decisionType"],
          properties: {
            decisionType: { type: "string", enum: ["dismissed", "resolved"] },
            reason: { type: "string", maxLength: 1000 },
          },
        }),
      },
      responses: {
        "200": {
          description: "Decision recorded and report returned",
          ...jsonContent({
            type: "object", required: ["report"],
            properties: { report: { $ref: "#/components/schemas/Report" } },
          }),
        },
        "400": errorResponse("Invalid report ID or decision"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Approved verified moderator or administrator required"),
        "404": errorResponse("Report not found or deleted target is hidden"),
        "409": errorResponse("Report already decided"),
      },
    },
  },
  "/api/moderation/reports/{reportId}/remove-announcement": {
    patch: {
      tags: ["Moderation"],
      summary: "Remove an announcement after resolving its report",
      description: "An approved verified moderator or administrator may remove an announcement only through a resolved report about that announcement. The announcement, report and saved rows stay stored for audit; student browse, detail and saved views no longer show it. Repeated removal returns 409.",
      security: [{ cookieAuth: [] }],
      parameters: [{ in: "path", name: "reportId", required: true, schema: { type: "integer", minimum: 1 } }],
      responses: {
        "204": { description: "Announcement hidden; history retained" },
        "400": errorResponse("Invalid report ID"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Approved verified moderator or administrator required"),
        "404": errorResponse("Report not found or unavailable"),
        "409": errorResponse("Report is unresolved, wrong target or announcement already removed"),
      },
    },
  },
  "/api/moderation/reports/{reportId}/remove-outing": {
    patch: {
      tags: ["Moderation"],
      summary: "Remove an outing after resolving its report",
      description: "An approved verified moderator or administrator may remove a reported outing after resolving the report, including after the outing starts. The outing, participation, reviews and report remain stored for audit. Removal hides the outing from student views and records the actor, time and required reason. Repeated removal returns 409.",
      security: [{ cookieAuth: [] }],
      parameters: [{ in: "path", name: "reportId", required: true, schema: { type: "integer", minimum: 1 } }],
      requestBody: { required: true, ...jsonContent({ type: "object", additionalProperties: false, required: ["reason"], properties: { reason: { type: "string", minLength: 1, maxLength: 2000 } } }) },
      responses: {
        "204": { description: "Outing hidden; history retained" },
        "400": errorResponse("Invalid report ID or removal reason"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Approved verified moderator or administrator required"),
        "404": errorResponse("Report not found or unavailable"),
        "409": errorResponse("Report is unresolved, wrong target or outing already removed"),
      },
    },
  },
  "/api/reports": {
    post: {
      tags: ["Moderation"],
      summary: "Submit a student report about one visible target",
      description: "A verified student may report a non-deleted user, an outing they may view, or a currently published announcement from a non-deleted organizer. A PostgreSQL stored procedure creates one pending report for exactly one target; triage and decisions use separate endpoints.",
      security: [{ cookieAuth: [] }],
      requestBody: {
        required: true,
        ...jsonContent({
          type: "object",
          additionalProperties: false,
          required: ["targetType", "targetId", "severity", "reason"],
          properties: {
            targetType: { type: "string", enum: ["user", "outing", "announcement"] },
            targetId: { type: "integer", minimum: 1 },
            severity: { type: "string", enum: ["low", "medium", "high"] },
            reason: { type: "string", minLength: 10, maxLength: 2000 },
          },
        }),
      },
      responses: {
        "201": {
          description: "Pending report created",
          ...jsonContent({
            type: "object",
            required: ["id", "targetType", "targetId", "severity", "reason", "submittedAt"],
            properties: {
              id: { type: "string" },
              targetType: { type: "string", enum: ["user", "outing", "announcement"] },
              targetId: { type: "string" },
              severity: { type: "string", enum: ["low", "medium", "high"] },
              reason: { type: "string" },
              submittedAt: { type: "string", format: "date-time" },
            },
          }),
        },
        "400": errorResponse("Invalid report or self-report"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Verified student required"),
        "404": errorResponse("Target not found or unavailable"),
      },
    },
  },
  "/api/blocks": {
    get: {
      tags: ["Blocks"],
      summary: "List users blocked by the signed-in user",
      description: "A deleted blocked user is shown as 'Deleted account' with no role; the record stays unblockable by ID.",
      security: [{ cookieAuth: [] }],
      responses: {
        "200": {
          description: "Current block list; deleted users keep an id for unblocking but expose no role",
          ...jsonContent({ $ref: "#/components/schemas/BlockList" }),
        },
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Verified email required"),
      },
    },
  },
  "/api/blocks/{userId}": {
    put: {
      tags: ["Blocks"],
      summary: "Block a user",
      description: "Idempotent for non-deleted users. Deleted accounts cannot be newly blocked.",
      security: [{ cookieAuth: [] }],
      parameters: [
        {
          in: "path",
          name: "userId",
          required: true,
          schema: { type: "integer", minimum: 1 },
        },
      ],
      responses: {
        "200": { description: "User is blocked" },
        "400": errorResponse("User ID is invalid or targets the caller"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Verified email required"),
        "404": errorResponse("Target user not found"),
      },
    },
    delete: {
      tags: ["Blocks"],
      summary: "Unblock a user",
      description: "Idempotent: deleting an absent block remains successful.",
      security: [{ cookieAuth: [] }],
      parameters: [
        {
          in: "path",
          name: "userId",
          required: true,
          schema: { type: "integer", minimum: 1 },
        },
      ],
      responses: {
        "204": { description: "User is not blocked" },
        "400": errorResponse("User ID is invalid"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Verified email required"),
      },
    },
  },
  "/api/moderation/account-sanctions": {
    get: {
      tags: ["Moderation"],
      summary: "List account sanctions",
      description: "Deleted targets' sanctions are visible only to administrators; approved moderators see non-deleted targets.",
      security: [{ cookieAuth: [] }],
      parameters: [
        {
          in: "query",
          name: "userId",
          schema: { type: "integer", minimum: 1 },
        },
        {
          in: "query",
          name: "status",
          schema: {
            type: "string",
            enum: ["active", "revoked", "all"],
            default: "active",
          },
        },
      ],
      responses: {
        "200": {
          description: "Sanctions",
          ...jsonContent({
            type: "object",
            required: ["sanctions"],
            properties: {
              sanctions: {
                type: "array",
                items: { $ref: "#/components/schemas/AccountSanction" },
              },
            },
          }),
        },
        "400": errorResponse("Filter is invalid"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Approved moderator or administrator required"),
      },
    },
  },
  "/api/moderation/users": {
    get: {
      tags: ["Moderation"],
      summary: "Search non-administrator users for moderation",
      description:
        "Paginated, at most 50 users per page. Deleted accounts are excluded by default; only administrators may use state=deleted for history. Available to approved moderators and administrators.",
      security: [{ cookieAuth: [] }],
      parameters: [
        {
          in: "query",
          name: "search",
          schema: { type: "string", maxLength: 150 },
          description: "Case-insensitive full-name or email search",
        },
        {
          in: "query",
          name: "role",
          schema: {
            type: "string",
            enum: ["student", "organizer", "moderator", "all"],
            default: "all",
          },
        },
        {
          in: "query",
          name: "state",
          schema: {
            type: "string",
            enum: ["active", "suspended", "banned", "deactivated", "deleted", "all"],
            default: "all",
          },
        },
        {
          in: "query",
          name: "page",
          schema: { type: "integer", minimum: 1, default: 1 },
        },
        {
          in: "query",
          name: "pageSize",
          schema: { type: "integer", minimum: 1, maximum: 50, default: 50 },
        },
      ],
      responses: {
        "200": {
          description: "Matching moderation targets with pagination",
          ...jsonContent({
            type: "object",
            required: ["users", "page", "pageSize", "total", "hasMore"],
            properties: {
              users: {
                type: "array",
                items: {
                  type: "object",
                  required: ["id", "fullName", "email", "role", "accountState", "moderatorApprovalStatus"],
                  properties: {
                    id: { type: "string" },
                    fullName: { type: "string" },
                    profilePhotoUrl: { type: "string", format: "uri", nullable: true },
                    email: { type: "string" },
                    role: { type: "string", enum: ["student", "organizer", "moderator"] },
                    accountState: { type: "string" },
                    deletedAt: { type: "string", format: "date-time", nullable: true },
                    moderatorApprovalStatus: {
                      type: "string",
                      enum: ["pending", "approved", "rejected"],
                      nullable: true,
                    },
                  },
                },
              },
              page: { type: "integer" },
              pageSize: { type: "integer" },
              total: { type: "integer" },
              hasMore: { type: "boolean" },
            },
          }),
        },
        "400": errorResponse("Search or filter is invalid"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Approved moderator or administrator required"),
      },
    },
  },
  "/api/moderation/users/{userId}/account-sanctions": {
    post: {
      tags: ["Moderation"],
      summary: "Issue a warning, suspension, or ban",
      description:
        "Approved moderators and administrators may issue standalone sanctions to non-deleted targets. Optionally link one resolved report whose target is this account, its hosted outing or its organizer announcement; a report may be linked to one sanction. Suspensions and bans revoke target sessions immediately and remain active until an administrator revokes them.",
      security: [{ cookieAuth: [] }],
      parameters: [
        {
          in: "path",
          name: "userId",
          required: true,
          schema: { type: "integer", minimum: 1 },
        },
      ],
      requestBody: {
        required: true,
        ...jsonContent({
          type: "object",
          required: ["type", "reason"],
          properties: {
            type: {
              type: "string",
              enum: ["warning", "suspension", "ban"],
            },
            reason: { type: "string", maxLength: 2000 },
            reportId: { type: "integer", minimum: 1, description: "Optional resolved report to link" },
          },
        }),
      },
      responses: {
        "201": {
          description: "Sanction issued",
          ...jsonContent({
            type: "object",
            required: ["sanction"],
            properties: {
              sanction: { $ref: "#/components/schemas/AccountSanction" },
            },
          }),
        },
        "400": errorResponse("Sanction is invalid or targets the caller"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Issuer is not allowed or target is an administrator"),
        "404": errorResponse("Target user or report not found"),
        "409": errorResponse("Conflicting account state, duplicate sanction, unresolved or mismatched report"),
      },
    },
  },
  "/api/moderation/account-sanctions/{sanctionId}/revoke": {
    post: {
      tags: ["Moderation"],
      summary: "Revoke an account sanction",
      description:
        "Administrator only. Account state is recalculated from the target's remaining active bans and suspensions.",
      security: [{ cookieAuth: [] }],
      parameters: [
        {
          in: "path",
          name: "sanctionId",
          required: true,
          schema: { type: "integer", minimum: 1 },
        },
      ],
      responses: {
        "200": {
          description: "Sanction revoked",
          ...jsonContent({
            type: "object",
            required: ["sanction"],
            properties: {
              sanction: { $ref: "#/components/schemas/AccountSanction" },
            },
          }),
        },
        "400": errorResponse("Sanction ID is invalid"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Administrator role required"),
        "404": errorResponse("Sanction not found"),
        "409": errorResponse("Sanction is already revoked or its target account was deleted"),
      },
    },
  },
} as const;
