const jsonContent = (schema: object) => ({
  content: { "application/json": { schema } },
});

const errorResponse = (description: string) => ({
  description,
  ...jsonContent({ $ref: "#/components/schemas/ErrorResponse" }),
});

export const moderationOpenApiSchemas = {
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
      issuedByUserId: { type: "string" },
      revokedByUserId: { type: "string", nullable: true },
      reportId: { type: "string", nullable: true },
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
  "/api/reports": {
    post: {
      tags: ["Moderation"],
      summary: "Submit a student report about one visible target",
      description: "A verified student may report a non-deleted user, an outing they may view, or a currently published announcement from a non-deleted organizer. This creates a pending report; triage and decisions are separate endpoints not implemented here. Each report targets exactly one record.",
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
        "Approved moderators and administrators may issue sanctions to non-deleted targets. Suspensions and bans revoke all target sessions immediately and remain active until an administrator revokes them.",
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
        "404": errorResponse("Target user not found"),
        "409": errorResponse("Conflicting account state or duplicate active sanction"),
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
