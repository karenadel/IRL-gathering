const jsonContent = (schema: object) => ({
  content: { "application/json": { schema } },
});

const errorResponse = (description: string) => ({
  description,
  ...jsonContent({ $ref: "#/components/schemas/ErrorResponse" }),
});

const dateParameters = [
  {
    in: "query",
    name: "from",
    schema: { type: "string", format: "date" },
    description: "Inclusive outing-date lower bound; ISO date or date-time.",
  },
  {
    in: "query",
    name: "to",
    schema: { type: "string", format: "date" },
    description: "Inclusive outing-date upper bound; ISO date or date-time.",
  },
] as const;

const paginationParameters = [
  {
    in: "query",
    name: "page",
    schema: { type: "integer", minimum: 1, default: 1 },
  },
  {
    in: "query",
    name: "limit",
    schema: { type: "integer", minimum: 1, maximum: 100, default: 25 },
  },
] as const;

const commonAdminResponses = {
  "400": errorResponse("Invalid report filters"),
  "401": errorResponse("Authentication required"),
  "403": errorResponse("Administrator role required"),
};

export const reportingOpenApiSchemas = {
  ReportPagination: {
    type: "object",
    required: ["page", "pageSize", "totalItems", "totalPages"],
    properties: {
      page: { type: "integer" },
      pageSize: { type: "integer" },
      totalItems: { type: "integer" },
      totalPages: { type: "integer" },
    },
  },
  ParticipationReportRow: {
    type: "object",
    required: [
      "outingId",
      "outingTitle",
      "outingDate",
      "studentId",
      "studentName",
      "requestedAt",
      "joinStatus",
      "attendanceStatus",
    ],
    properties: {
      outingId: { type: "string" },
      outingTitle: { type: "string" },
      outingDate: { type: "string", format: "date-time" },
      studentId: { type: "string" },
      studentName: { type: "string" },
      requestedAt: { type: "string", format: "date-time" },
      joinStatus: {
        type: "string",
        enum: ["pending", "accepted", "rejected"],
      },
      attendanceStatus: {
        type: "string",
        enum: ["not_recorded", "attended", "no_show"],
      },
    },
  },
  OutingActivityReportRow: {
    type: "object",
    required: [
      "outingId",
      "outingTitle",
      "hostId",
      "hostName",
      "interestId",
      "interestName",
      "venueId",
      "venueName",
      "outingDate",
      "budgetPerPerson",
      "capacity",
      "acceptedParticipants",
      "confirmedAttendances",
      "status",
    ],
    properties: {
      outingId: { type: "string" },
      outingTitle: { type: "string" },
      hostId: { type: "string" },
      hostName: { type: "string" },
      interestId: { type: "string" },
      interestName: { type: "string" },
      venueId: { type: "string" },
      venueName: { type: "string" },
      outingDate: { type: "string", format: "date-time" },
      budgetPerPerson: { type: "number", nullable: true },
      capacity: { type: "integer" },
      acceptedParticipants: { type: "integer" },
      confirmedAttendances: { type: "integer" },
      status: { type: "string", enum: ["open", "completed", "cancelled"] },
    },
  },
};

export const reportingOpenApiPaths = {
  "/api/admin/statistics/outings": {
    get: {
      tags: ["Reporting"],
      summary: "Get Pair A outing, attendance and carpool statistics",
      description:
        "Administrator-only. Rate and utilization values are percentages.",
      security: [{ cookieAuth: [] }],
      responses: {
        "200": {
          description: "Eight managerial statistics",
          ...jsonContent({
            type: "object",
            required: [
              "completedOutings",
              "confirmedAttendances",
              "averageAttendancePerCompletedOuting",
              "averageOutingBudget",
              "totalAcceptedCarpoolPassengers",
              "attendanceRate",
              "pendingParticipationRequests",
              "averageCapacityUtilization",
            ],
            properties: {
              completedOutings: { type: "integer" },
              confirmedAttendances: { type: "integer" },
              averageAttendancePerCompletedOuting: { type: "number" },
              averageOutingBudget: { type: "number" },
              totalAcceptedCarpoolPassengers: { type: "integer" },
              attendanceRate: { type: "number" },
              pendingParticipationRequests: { type: "integer" },
              averageCapacityUtilization: { type: "number" },
            },
          }),
        },
        "401": commonAdminResponses["401"],
        "403": commonAdminResponses["403"],
      },
    },
  },
  "/api/admin/reports/participation": {
    get: {
      tags: ["Reporting"],
      summary: "Get the participation and attendance detailed report",
      security: [{ cookieAuth: [] }],
      parameters: [
        ...dateParameters,
        {
          in: "query",
          name: "joinStatus",
          schema: {
            type: "string",
            enum: ["all", "pending", "accepted", "rejected"],
            default: "all",
          },
        },
        {
          in: "query",
          name: "attendanceStatus",
          schema: {
            type: "string",
            enum: ["all", "not_recorded", "attended", "no_show"],
            default: "all",
          },
        },
        {
          in: "query",
          name: "groupBy",
          schema: { type: "string", enum: ["none", "outing"], default: "outing" },
        },
        {
          in: "query",
          name: "sortBy",
          schema: { type: "string", enum: ["date", "student"], default: "date" },
        },
        {
          in: "query",
          name: "order",
          schema: { type: "string", enum: ["asc", "desc"], default: "desc" },
        },
        ...paginationParameters,
      ],
      responses: {
        "200": {
          description: "Filtered participation rows",
          ...jsonContent({
            type: "object",
            required: ["groupBy", "rows", "pagination"],
            properties: {
              groupBy: { type: "string", enum: ["none", "outing"] },
              rows: {
                type: "array",
                items: { $ref: "#/components/schemas/ParticipationReportRow" },
              },
              pagination: { $ref: "#/components/schemas/ReportPagination" },
            },
          }),
        },
        ...commonAdminResponses,
      },
    },
  },
  "/api/admin/reports/outings": {
    get: {
      tags: ["Reporting"],
      summary: "Get the outing activity detailed report",
      security: [{ cookieAuth: [] }],
      parameters: [
        ...dateParameters,
        { in: "query", name: "interestId", schema: { type: "integer", minimum: 1 } },
        {
          in: "query",
          name: "status",
          schema: {
            type: "string",
            enum: ["all", "open", "completed", "cancelled"],
            default: "all",
          },
        },
        {
          in: "query",
          name: "groupBy",
          schema: { type: "string", enum: ["none", "interest"], default: "interest" },
        },
        {
          in: "query",
          name: "sortBy",
          schema: { type: "string", enum: ["date", "attendance"], default: "date" },
        },
        {
          in: "query",
          name: "order",
          schema: { type: "string", enum: ["asc", "desc"], default: "desc" },
        },
        ...paginationParameters,
      ],
      responses: {
        "200": {
          description: "Filtered outing activity rows",
          ...jsonContent({
            type: "object",
            required: ["groupBy", "rows", "pagination"],
            properties: {
              groupBy: { type: "string", enum: ["none", "interest"] },
              rows: {
                type: "array",
                items: { $ref: "#/components/schemas/OutingActivityReportRow" },
              },
              pagination: { $ref: "#/components/schemas/ReportPagination" },
            },
          }),
        },
        ...commonAdminResponses,
      },
    },
  },
};
