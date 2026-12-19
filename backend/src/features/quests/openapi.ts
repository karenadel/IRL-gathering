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
const QUEST_TYPE_VALUES = [
  "outings_attended",
  "outings_hosted",
  "reviews_written",
  "memories_shared",
  "comments_written",
  "interests_explored",
];
const questIdParam = { name: "questId", in: "path", required: true, schema: { type: "integer", minimum: 1 } };
const levelFields = {
  level: { type: "integer", description: "Derived from total reward points: 50 × level × (level − 1)." },
  levelTitle: { type: "string" },
  pointsIntoLevel: { type: "integer" },
  levelSpan: { type: "integer" },
  pointsToNextLevel: { type: "integer" },
};
const quest = {
  type: "object",
  properties: {
    id: { type: "string" },
    name: { type: "string" },
    description: { type: "string", nullable: true },
    questType: { type: "string", enum: QUEST_TYPE_VALUES },
    targetValue: { type: "integer" },
    rewardPoints: { type: "integer" },
    startAt: { type: "string", format: "date-time" },
    endAt: { type: "string", format: "date-time" },
    isEnabled: { type: "boolean" },
    state: { type: "string", enum: ["active", "scheduled", "ended", "paused"] },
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
    questType: { type: "string", enum: QUEST_TYPE_VALUES },
    targetValue: { type: "integer" },
    rewardPoints: { type: "integer" },
    startAt: { type: "string", format: "date-time" },
    endAt: { type: "string", format: "date-time" },
    progress: { type: "integer", description: "Derived from eligible records that fall inside the quest window; never stored." },
    completed: { type: "boolean" },
    canComplete: { type: "boolean", description: "True only while the quest is active, unrewarded and the target is reached." },
    state: { type: "string", enum: ["active", "ended"], description: "Ended quests stay visible for 7 days with no claim button." },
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
      description: "Progress types: outings_attended, outings_hosted, reviews_written, memories_shared, comments_written and interests_explored. Only records inside the quest window count.",
      security: [{ cookieAuth: [] }],
      requestBody: {
        required: true,
        content: { "application/json": { schema: {
          type: "object", additionalProperties: false,
          required: ["questName", "questType", "targetValue", "rewardPoints", "startAt", "endAt"],
          properties: {
            questName: { type: "string", maxLength: 150 },
            description: { type: "string", nullable: true, maxLength: 4000 },
            questType: { type: "string", enum: QUEST_TYPE_VALUES },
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
      summary: "Update a quest or toggle its enabled state",
      description: "Sending only { isEnabled } toggles availability through the app-called simple quest-state procedure. A full edit updates name, description, dates and availability; quest type, target, reward and badge are locked once any student has completed the quest.",
      security: [{ cookieAuth: [] }],
      parameters: [questIdParam],
      requestBody: {
        required: true,
        content: { "application/json": { schema: {
          type: "object", additionalProperties: false,
          required: ["name", "startAt", "endAt"],
          properties: {
            name: { type: "string", minLength: 1, maxLength: 150 },
            description: { type: "string", nullable: true, maxLength: 4000 },
            questType: { type: "string", enum: QUEST_TYPE_VALUES },
            targetValue: { type: "integer", minimum: 1, maximum: 1000 },
            rewardPoints: { type: "integer", minimum: 0, maximum: 10000 },
            startAt: { type: "string", format: "date-time" },
            endAt: { type: "string", format: "date-time" },
            isEnabled: { type: "boolean" },
            badgeId: { type: "integer", minimum: 1, nullable: true },
          },
        } } },
      },
      responses: {
        "200": { description: "Quest updated, or enabled flag changed when only isEnabled was sent", content: { "application/json": { schema: quest } } },
        "400": { description: "Invalid request" },
        "401": { description: "Authentication required" },
        "403": { description: "Administrator with verified email required" },
        "404": { description: "Quest or badge does not exist" },
        "409": { description: "Quest has completions and locked reward fields were changed" },
      },
    },
    delete: {
      tags: ["Admin quests"],
      summary: "Delete an unused quest",
      description: "Only quests with no recorded student completions can be deleted; pause quests with completions instead.",
      security: [{ cookieAuth: [] }],
      parameters: [questIdParam],
      responses: {
        "204": { description: "Quest deleted" },
        "400": { description: "Invalid quest ID" },
        "401": { description: "Authentication required" },
        "403": { description: "Administrator with verified email required" },
        "404": { description: "Quest does not exist" },
        "409": { description: "Quest has student completions" },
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
      description: "An administrator creates a badge through the app-called simple badge-creation procedure.",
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
  "/api/admin/badges/{badgeId}": {
    patch: {
      tags: ["Admin quests"],
      summary: "Update a badge definition",
      description: "Updates badge name, description and optional HTTPS image URL. Existing quests keep referencing the badge.",
      security: [{ cookieAuth: [] }],
      parameters: [{ name: "badgeId", in: "path", required: true, schema: { type: "integer", minimum: 1 } }],
      requestBody: {
        required: true,
        content: { "application/json": { schema: {
          type: "object", additionalProperties: false, required: ["name"],
          properties: {
            name: { type: "string", minLength: 1, maxLength: 100 },
            description: { type: "string", nullable: true, maxLength: 2000 },
            imageUrl: { type: "string", nullable: true, maxLength: 2048, description: "HTTPS URL" },
          },
        } } },
      },
      responses: {
        "200": { description: "Badge updated", content: { "application/json": { schema: { type: "object", properties: { badge: { ...badge, nullable: false } } } } } },
        "400": { description: "Invalid badge" },
        "401": { description: "Authentication required" },
        "403": { description: "Administrator with verified email required" },
        "404": { description: "Badge does not exist" },
      },
    },
    delete: {
      tags: ["Admin quests"],
      summary: "Delete a badge definition",
      description: "Deleting a badge detaches it from any quests that referenced it; those quests remain without a badge.",
      security: [{ cookieAuth: [] }],
      parameters: [{ name: "badgeId", in: "path", required: true, schema: { type: "integer", minimum: 1 } }],
      responses: {
        "204": { description: "Badge deleted" },
        "400": { description: "Invalid badge ID" },
        "401": { description: "Authentication required" },
        "403": { description: "Administrator with verified email required" },
        "404": { description: "Badge does not exist" },
      },
    },
  },
  "/api/quests": {
    get: {
      tags: ["Quests"],
      summary: "List active and recently ended quests with derived progress and level",
      security: [{ cookieAuth: [] }],
      responses: {
        "200": { description: "Quests and derived student summary", content: { "application/json": { schema: { type: "object", properties: {
          quests: { type: "array", items: studentQuest },
          summary: { type: "object", properties: {
            totalPoints: { type: "integer" },
            rank: { type: "integer", nullable: true },
            completedQuests: { type: "integer" },
            badges: { type: "integer" },
            ...levelFields,
          } },
        } } } } },
        "401": { description: "Authentication required" },
        "403": { description: "Student role and verified email required" },
      },
    },
  },
  "/api/quests/{questId}/complete": {
    post: {
      tags: ["Quests"],
      summary: "Complete an eligible quest once",
      description: "The database procedure rechecks the active window, the student account, window-scoped derived progress and prior completion before recording the award.",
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
        "200": { description: "Distinct earned badges, first award date and reward-derived tier" },
        "401": { description: "Authentication required" },
        "403": { description: "Student role and verified email required" },
      },
    },
  },
  "/api/quests/leaderboard": {
    get: {
      tags: ["Quests"],
      summary: "Derived quest-point leaderboard",
      description: "Top 20 active, non-deleted students by total reward points from recorded completions, plus the signed-in student's rank even outside the top 20. Ties are ordered by student ID; no leaderboard row is stored.",
      security: [{ cookieAuth: [] }],
      responses: {
        "200": { description: "Leaderboard", content: { "application/json": { schema: { type: "object", properties: {
          leaderboard: { type: "array", items: { type: "object", properties: {
            rank: { type: "integer" },
            student: { type: "object", properties: { id: { type: "string" }, fullName: { type: "string" }, profilePhotoUrl: { type: "string", format: "uri", nullable: true } } },
            points: { type: "integer" },
            badges: { type: "integer" },
            ...levelFields,
          } } },
          me: { type: "object", nullable: true, description: "Signed-in student's rank and points, or null before their first completion" },
        } } } } },
        "401": { description: "Authentication required" },
        "403": { description: "Student role and verified email required" },
      },
    },
  },
};
