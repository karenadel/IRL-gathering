const badge = {
  type: "object",
  nullable: true,
  properties: {
    id: { type: "string" },
    name: { type: "string" },
    description: { type: "string", nullable: true },
    imageUrl: { type: "string", nullable: true },
  },
};
const questIdParam = { name: "questId", in: "path", required: true, schema: { type: "integer", minimum: 1 } };
const quest = {
  type: "object",
  properties: {
    id: { type: "string" },
    name: { type: "string" },
    description: { type: "string", nullable: true },
    questType: { type: "string", enum: ["outings_attended", "outings_hosted"] },
    targetValue: { type: "integer" },
    rewardPoints: { type: "integer" },
    startAt: { type: "string", format: "date-time" },
    endAt: { type: "string", format: "date-time" },
    isEnabled: { type: "boolean" },
    badge,
    completionCount: { type: "integer" },
  },
};
const studentQuest = {
  type: "object",
  properties: {
    id: { type: "string" },
    name: { type: "string" },
    description: { type: "string", nullable: true },
    questType: { type: "string" },
    targetValue: { type: "integer" },
    rewardPoints: { type: "integer" },
    endAt: { type: "string", format: "date-time" },
    progress: { type: "integer", description: "Derived from completed outings and attended participation; never stored." },
    completed: { type: "boolean" },
    canComplete: { type: "boolean" },
    badge,
  },
};

export const questOpenApiPaths = {
  "/api/admin/quests": {
    get: {
      tags: ["Admin quests"],
      summary: "List quest definitions with completion counts",
      security: [{ cookieAuth: [] }],
      responses: {
        "200": { description: "Quests", content: { "application/json": { schema: { type: "object", properties: { quests: { type: "array", items: quest } } } } } },
        "401": { description: "Authentication required" },
        "403": { description: "Administrator with verified email required" },
      },
    },
    post: {
      tags: ["Admin quests"],
      summary: "Define a quest and its reward",
      description: "Supported progress types are outings_attended (accepted, attended participation on completed outings) and outings_hosted (completed outings hosted).",
      security: [{ cookieAuth: [] }],
      requestBody: {
        required: true,
        content: { "application/json": { schema: {
          type: "object", additionalProperties: false,
          required: ["questName", "questType", "targetValue", "rewardPoints", "startAt", "endAt"],
          properties: {
            questName: { type: "string", maxLength: 150 },
            description: { type: "string", nullable: true, maxLength: 4000 },
            questType: { type: "string", enum: ["outings_attended", "outings_hosted"] },
            targetValue: { type: "integer", minimum: 1, maximum: 1000 },
            rewardPoints: { type: "integer", minimum: 0, maximum: 10000 },
            startAt: { type: "string", format: "date-time" },
            endAt: { type: "string", format: "date-time" },
            isEnabled: { type: "boolean", default: true },
            badgeId: { type: "integer", minimum: 1, nullable: true },
          },
        } } },
      },
      responses: {
        "201": { description: "Quest created", content: { "application/json": { schema: quest } } },
        "400": { description: "Invalid definition" },
        "401": { description: "Authentication required" },
        "403": { description: "Administrator with verified email required" },
        "404": { description: "Badge does not exist" },
      },
    },
  },
  "/api/admin/quests/{questId}": {
    patch: {
      tags: ["Admin quests"],
      summary: "Activate or deactivate a quest",
      security: [{ cookieAuth: [] }],
      parameters: [questIdParam],
      requestBody: {
        required: true,
        content: { "application/json": { schema: {
          type: "object", additionalProperties: false, required: ["isEnabled"],
          properties: { isEnabled: { type: "boolean" } },
        } } },
      },
      responses: {
        "200": { description: "Quest state changed" },
        "400": { description: "Invalid request" },
        "401": { description: "Authentication required" },
        "403": { description: "Administrator with verified email required" },
        "404": { description: "Quest does not exist" },
      },
    },
  },
  "/api/admin/badges": {
    get: {
      tags: ["Admin quests"],
      summary: "List badge definitions",
      security: [{ cookieAuth: [] }],
      responses: {
        "200": { description: "Badges", content: { "application/json": { schema: { type: "object", properties: { badges: { type: "array", items: badge } } } } } },
        "401": { description: "Authentication required" },
        "403": { description: "Administrator with verified email required" },
      },
    },
    post: {
      tags: ["Admin quests"],
      summary: "Define a badge",
      security: [{ cookieAuth: [] }],
      requestBody: {
        required: true,
        content: { "application/json": { schema: {
          type: "object", additionalProperties: false, required: ["badgeName"],
          properties: {
            badgeName: { type: "string", maxLength: 100 },
            description: { type: "string", nullable: true, maxLength: 2000 },
            badgeImageUrl: { type: "string", nullable: true, maxLength: 2048, description: "HTTPS URL" },
          },
        } } },
      },
      responses: {
        "201": { description: "Badge created" },
        "400": { description: "Invalid badge" },
        "401": { description: "Authentication required" },
        "403": { description: "Administrator with verified email required" },
      },
    },
  },
  "/api/quests": {
    get: {
      tags: ["Quests"],
      summary: "List current quests with derived student progress",
      security: [{ cookieAuth: [] }],
      responses: {
        "200": { description: "Active quests", content: { "application/json": { schema: { type: "object", properties: { quests: { type: "array", items: studentQuest } } } } } },
        "401": { description: "Authentication required" },
        "403": { description: "Student role and verified email required" },
      },
    },
  },
  "/api/quests/{questId}/complete": {
    post: {
      tags: ["Quests"],
      summary: "Complete an eligible quest once",
      description: "The database procedure rechecks the active window, the student account, derived progress and prior completion before recording the award.",
      security: [{ cookieAuth: [] }],
      parameters: [questIdParam],
      responses: {
        "201": { description: "Quest completed", content: { "application/json": { schema: { type: "object", properties: {
          questId: { type: "string" },
          completedAt: { type: "string", format: "date-time" },
          rewardPoints: { type: "integer" },
          badge,
        } } } } },
        "401": { description: "Authentication required" },
        "403": { description: "Student role and verified email required" },
        "404": { description: "Quest does not exist" },
        "409": { description: "Inactive, already completed or target not reached" },
      },
    },
  },
  "/api/quests/badges": {
    get: {
      tags: ["Quests"],
      summary: "List badges earned by the signed-in student",
      security: [{ cookieAuth: [] }],
      responses: {
        "200": { description: "Earned badges" },
        "401": { description: "Authentication required" },
        "403": { description: "Student role and verified email required" },
      },
    },
  },
  "/api/quests/leaderboard": {
    get: {
      tags: ["Quests"],
      summary: "Derived quest-point leaderboard",
      description: "Top 20 active, non-deleted students by total reward points from recorded completions. Ties are ordered by student ID; no leaderboard row is stored.",
      security: [{ cookieAuth: [] }],
      responses: {
        "200": { description: "Leaderboard", content: { "application/json": { schema: { type: "object", properties: {
          leaderboard: { type: "array", items: { type: "object", properties: {
            rank: { type: "integer" },
            student: { type: "object", properties: { id: { type: "string" }, fullName: { type: "string" } } },
            points: { type: "integer" },
            badges: { type: "integer" },
          } } },
        } } } } },
        "401": { description: "Authentication required" },
        "403": { description: "Student role and verified email required" },
      },
    },
  },
};
