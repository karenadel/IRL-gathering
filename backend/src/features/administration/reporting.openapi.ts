const error = (description: string) => ({
  description,
  content: { "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } } },
});
const id = { type: "string" };
const date = { type: "string", format: "date-time" };
const nullableDate = { ...date, nullable: true };
const nullableId = { ...id, nullable: true };
const integer = { type: "integer", minimum: 0 };
const json = (schema: object) => ({ content: { "application/json": { schema } } });

export const reportingOpenApiPaths = {
  "/api/admin/statistics": {
    get: {
      tags: ["Administration"],
      summary: "Get B-owned managerial statistics",
      description: "Administrator-only live database aggregates. Verified students excludes soft-deleted accounts; average includes all stored outing reviews (null before any review); unresolved means no decision timestamp, including reports against deleted accounts.",
      security: [{ cookieAuth: [] }],
      responses: {
        "200": {
          description: "Three live statistics",
          ...json({
            type: "object",
            required: ["verifiedStudents", "averageOutingRating", "unresolvedReports"],
            properties: {
              verifiedStudents: integer,
              averageOutingRating: { type: "number", nullable: true, description: "Arithmetic mean of stored Review.rating values" },
              unresolvedReports: integer,
            },
          }),
        },
        "401": error("Authentication required"),
        "403": error("Administrator role required"),
      },
    },
  },
  "/api/admin/reports/moderation": {
    get: {
      tags: ["Administration"],
      summary: "Detailed report decisions and account sanctions",
      description: "Administrator-only audit. Decisions and sanctions are independently paginated (25 each); filters apply to their respective table. Standalone sanctions have null reportId. Includes deleted-account history, but not contact, email or venue details. Sort uses decision/issue timestamp then ID.",
      security: [{ cookieAuth: [] }],
      parameters: [
        { in: "query", name: "page", schema: { type: "integer", minimum: 1, maximum: 100000, default: 1 } },
        { in: "query", name: "decision", schema: { type: "string", enum: ["all", "resolved", "dismissed"], default: "all" } },
        { in: "query", name: "sanctionType", schema: { type: "string", enum: ["all", "warning", "suspension", "ban"], default: "all" } },
        { in: "query", name: "sort", schema: { type: "string", enum: ["newest", "oldest"], default: "newest" } },
      ],
      responses: {
        "200": {
          description: "Two independently paginated detailed tables",
          ...json({
            type: "object",
            required: ["decisions", "sanctions", "page", "pageSize", "decisionTotal", "sanctionTotal"],
            properties: {
              decisions: {
                type: "array",
                items: {
                  type: "object",
                  required: ["id", "submittedByStudentId", "targetType", "targetId", "submittedAt", "severity", "reason", "decisionType", "decisionReason", "decidedAt", "decidedByModeratorId"],
                  properties: {
                    id, submittedByStudentId: id,
                    targetType: { type: "string", enum: ["user", "outing", "announcement"] },
                    targetId: id, submittedAt: date, severity: { type: "string" },
                    reason: { type: "string" },
                    decisionType: { type: "string", enum: ["resolved", "dismissed"] },
                    decisionReason: { type: "string", nullable: true },
                    decidedAt: date, decidedByModeratorId: nullableId,
                  },
                },
              },
              sanctions: {
                type: "array",
                items: {
                  type: "object",
                  required: ["id", "reportId", "receivedByUserId", "issuedByUserId", "revokedByUserId", "sanctionType", "reason", "issuedAt", "expiresAt", "revokedAt"],
                  properties: {
                    id, reportId: nullableId, receivedByUserId: id, issuedByUserId: id, revokedByUserId: nullableId,
                    sanctionType: { type: "string", enum: ["warning", "suspension", "ban"] },
                    reason: { type: "string" }, issuedAt: date, expiresAt: nullableDate, revokedAt: nullableDate,
                  },
                },
              },
              page: { type: "integer" }, pageSize: { type: "integer", enum: [25] },
              decisionTotal: integer, sanctionTotal: integer,
            },
          }),
        },
        "400": error("Invalid page or filter"),
        "401": error("Authentication required"),
        "403": error("Administrator role required"),
      },
    },
  },
};
