const jsonContent = (schema: object) => ({
  content: { "application/json": { schema } },
});

const errorResponse = (description: string) => ({
  description,
  ...jsonContent({ $ref: "#/components/schemas/ErrorResponse" }),
});

export const administrationOpenApiPaths = {
  "/api/admin/moderator-requests": {
    get: {
      tags: ["Administration"],
      summary: "List verified moderator applications",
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
        "200": { description: "Moderator application queue" },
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
            reason: { type: "string", maxLength: 1000, nullable: true },
          },
        }),
      },
      responses: {
        "200": { description: "Application decided" },
        "400": errorResponse("Decision is invalid"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Administrator role required"),
        "404": errorResponse("Moderator application not found"),
        "409": errorResponse("Application is unverified or already decided"),
      },
    },
  },
} as const;
