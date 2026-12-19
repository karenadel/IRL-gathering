const jsonContent = (schema: object) => ({
  content: { "application/json": { schema } },
});

const errorResponse = (description: string) => ({
  description,
  ...jsonContent({ $ref: "#/components/schemas/ErrorResponse" }),
});

export const administrationOpenApiPaths = {
  ...Object.fromEntries((["deactivate", "activate"] as const).map((action) => [
    `/api/admin/accounts/{userId}/${action}`,
    { post: {
      tags: ["Administration"],
      summary: `${action === "deactivate" ? "Pause" : "Restore"} a non-deleted account`,
      description: "Separate from irreversible deletion and disciplinary sanctions. Only the absolute administrator may change another regular administrator; nobody may change themselves or the absolute administrator. Deactivation requires and records a reason, revokes sessions and pending staff invitations. Activation refuses accounts with active suspension/ban.",
      security: [{ cookieAuth: [] }],
      parameters: [{ in: "path", name: "userId", required: true, schema: { type: "integer", minimum: 1 } }],
      ...(action === "deactivate" ? { requestBody: { required: true, ...jsonContent({
        type: "object", required: ["reason"], additionalProperties: false,
        properties: { reason: { type: "string", minLength: 1, maxLength: 1000 } },
      }) } } : {}),
      responses: {
        "200": { description: "New account state", ...jsonContent({ type: "object", properties: {
          id: { type: "string" }, accountState: { type: "string", enum: ["active", "deactivated"] },
        } }) },
         "400": errorResponse("Invalid account ID or reason"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Actor or target forbidden"),
        "404": errorResponse("Account not found"),
        "409": errorResponse("Deleted, wrong state or active sanction"),
      },
    } },
  ])),
  "/api/admin/administrators": {
    get: {
      tags: ["Administration"],
      summary: "List administrator accounts",
      description: "Administrator-only. Includes deleted administrators for audit and marks the absolute administrator.",
      security: [{ cookieAuth: [] }],
      parameters: [
        { in: "query", name: "search", schema: { type: "string", maxLength: 150 } },
        { in: "query", name: "page", schema: { type: "integer", minimum: 1, default: 1 } },
      ],
      responses: {
        "200": {
          description: "Administrator directory (25 per page)",
          ...jsonContent({
            type: "object",
            required: ["administrators", "page", "pageSize", "total", "hasMore"],
            properties: {
              administrators: {
                type: "array",
                items: {
                  type: "object",
                   required: ["id", "fullName", "email", "accountState", "deletedAt", "isAbsolute", "createdAt", "createdByAdminId"],
                  properties: {
                    id: { type: "string" },
                    fullName: { type: "string" },
                    profilePhotoUrl: { type: "string", format: "uri", nullable: true },
                    email: { type: "string" },
                     accountState: { type: "string" },
                     deletedAt: { type: "string", format: "date-time", nullable: true },
                     isAbsolute: { type: "boolean" },
                    createdAt: { type: "string", format: "date-time" },
                    createdByAdminId: { type: "string", nullable: true },
                    createdByName: { type: "string", nullable: true },
                    deletedByAdminId: { type: "string", nullable: true },
                    deletedByName: { type: "string", nullable: true },
                    deactivatedByAdminId: { type: "string", nullable: true },
                    deactivatedByName: { type: "string", nullable: true },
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
        "400": errorResponse("Invalid search or page"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Administrator role required"),
      },
    },
  },
  "/api/admin/accounts/{userId}": {
    get: {
      tags: ["Administration"],
      summary: "View account details and moderation counts",
      description: "Administrator-only. Includes private contact, deletion actor/time and role-specific fields for both active and deleted accounts; never exposed through the shared directory.",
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
        "200": {
          description: "Account detail",
          ...jsonContent({
            type: "object",
            required: ["account"],
            properties: {
              account: {
                type: "object",
                  required: ["id", "fullName", "email", "contact", "gender", "role", "accountState", "deactivationReason", "deactivatedAt", "deactivatedByAdminId", "deletedAt", "deletedByAdminId", "emailVerifiedAt", "createdAt", "student", "organizer", "moderator", "administrator", "counts"],
                properties: {
                  id: { type: "string" },
                  fullName: { type: "string" },
                  profilePhotoUrl: { type: "string", format: "uri", nullable: true },
                  email: { type: "string" },
                  contact: { type: "string" },
                  gender: { type: "string" },
                  role: { type: "string" },
                   accountState: { type: "string" },
                   deactivatedByAdminId: { type: "string", nullable: true },
                   deactivatedByName: { type: "string", nullable: true },
                   deletedAt: { type: "string", format: "date-time", nullable: true },
                   deletedByAdminId: { type: "string", nullable: true },
                   deletedByName: { type: "string", nullable: true },
                  emailVerifiedAt: { type: "string", format: "date-time", nullable: true },
                  createdAt: { type: "string", format: "date-time" },
                  student: {
                    type: "object",
                    nullable: true,
                    properties: {
                      academicYear: { type: "integer" },
                      budgetPreference: { type: "string", nullable: true },
                      onboardingCompletedAt: { type: "string", format: "date-time", nullable: true },
                    },
                  },
                  organizer: {
                    type: "object",
                    nullable: true,
                    properties: {
                      organization: {
                        type: "object",
                        nullable: true,
                        properties: {
                          id: { type: "string" },
                          name: { type: "string" },
                          type: { type: "string" },
                          logoUrl: { type: "string", format: "uri", nullable: true },
                        },
                      },
                    },
                  },
                  moderator: {
                    type: "object",
                    nullable: true,
                    properties: {
                      approvalStatus: { type: "string", enum: ["pending", "approved", "rejected"] },
                      requestedAt: { type: "string", format: "date-time" },
                      decidedAt: { type: "string", format: "date-time", nullable: true },
                      decisionReason: { type: "string", nullable: true },
                      createdByAdminId: { type: "string", nullable: true },
                    },
                  },
                  administrator: {
                    type: "object",
                    nullable: true,
                    properties: {
                      createdByAdminId: { type: "string", nullable: true },
                      isAbsolute: { type: "boolean" },
                    },
                  },
                  counts: {
                    type: "object",
                    required: ["reportsAgainst", "activeSanctions", "completedOutings"],
                    properties: {
                      reportsAgainst: { type: "integer" },
                      activeSanctions: { type: "integer" },
                      completedOutings: { type: "integer" },
                    },
                  },
                },
              },
            },
          }),
        },
        "400": errorResponse("Invalid user ID"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Administrator role required"),
        "404": errorResponse("Account not found"),
      },
    },
    delete: {
      tags: ["Administration"],
      summary: "Anonymize an account with the separate owner password",
      description: "Administrators may delete non-admins; only the designated absolute administrator may delete another regular administrator. Never deletes the actor or the absolute administrator. Preserves historical relationships under a Deleted user identity, removes personal account details and contact preferences, invalidates sessions and reset codes, and frees the original email for a new signup. The deleted account cannot be restored.",
      security: [{ cookieAuth: [] }],
      parameters: [{
        in: "path",
        name: "userId",
        required: true,
        schema: { type: "integer", minimum: 1 },
      }],
      requestBody: {
        required: true,
        ...jsonContent({
          type: "object",
          required: ["deletionPassword"],
          properties: {
            deletionPassword: { type: "string", format: "password", minLength: 12 },
          },
        }),
      },
      responses: {
        "204": { description: "Account anonymized; original email is available for signup" },
        "400": errorResponse("Invalid user ID"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Role, target or deletion password forbidden"),
        "404": errorResponse("Account not found"),
        "409": errorResponse("Account already deleted"),
        "429": errorResponse("Deletion attempt rate limit reached"),
        "503": errorResponse("Owner deletion password hash is not configured"),
      },
    },
  },
  "/api/admin/moderator-requests": {
    get: {
      tags: ["Administration"],
      summary: "List verified moderator applications",
      description: "Deleted applicants do not appear in the active request queue.",
      security: [{ cookieAuth: [] }],
      parameters: [
        {
          in: "query",
          name: "status",
          schema: {
            type: "string",
            enum: ["pending", "approved", "rejected", "all"],
            default: "pending",
          },
        },
      ],
      responses: {
        "200": {
          description: "Moderator application queue with account state per request",
          ...jsonContent({
            type: "object",
            required: ["requests"],
            properties: {
              requests: {
                type: "array",
                items: {
                  type: "object",
                  required: ["userId", "fullName", "email", "accountState", "status", "requestedAt", "decidedAt", "decisionReason"],
                  properties: {
                    userId: { type: "string" },
                    fullName: { type: "string" },
                    profilePhotoUrl: { type: "string", format: "uri", nullable: true },
                    email: { type: "string" },
                    accountState: { type: "string" },
                    deactivationReason: { type: "string", nullable: true },
                    deactivatedAt: { type: "string", format: "date-time", nullable: true },
                    deactivatedByAdminId: { type: "string", nullable: true },
                    status: { type: "string" },
                    requestedAt: { type: "string", format: "date-time" },
                    decidedAt: { type: "string", format: "date-time", nullable: true },
                    decisionReason: { type: "string", nullable: true },
                  },
                },
              },
            },
          }),
        },
        "400": errorResponse("Status filter is invalid"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Administrator role required"),
      },
    },
  },
  "/api/admin/moderator-requests/{userId}/decision": {
    post: {
      tags: ["Administration"],
      summary: "Approve or reject a pending moderator application",
      description: "Approvals require only a decision and record no reason. A rejection may include an optional reason (up to 1000 characters).",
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
          required: ["decision"],
          properties: {
            decision: {
              type: "string",
              enum: ["approved", "rejected"],
            },
            reason: {
              type: "string",
              maxLength: 1000,
              nullable: true,
              description: "Optional for rejection; ignored for approval.",
            },
          },
        }),
      },
      responses: {
        "200": {
          description: "Application decided; approval returns decisionReason: null",
          ...jsonContent({
            type: "object",
            required: ["request"],
            properties: {
              request: {
                type: "object",
                required: ["userId", "status", "decidedAt", "decisionReason"],
                properties: {
                  userId: { type: "string" },
                  status: { type: "string", enum: ["approved", "rejected"] },
                  decidedAt: { type: "string", format: "date-time" },
                  decisionReason: { type: "string", nullable: true },
                },
              },
            },
          }),
        },
        "400": errorResponse("Decision is invalid"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Administrator role required"),
        "404": errorResponse("Moderator application not found"),
        "409": errorResponse("Application is unverified or already decided"),
      },
    },
  },
} as const;
