const outingId = { name: "outingId", in: "path", required: true, schema: { type: "integer", minimum: 1 } };
const memoryId = { name: "memoryId", in: "path", required: true, schema: { type: "integer", minimum: 1 } };
const author = { type: "object", properties: {
  id: { type: "string", nullable: true }, fullName: { type: "string" },
  profilePhotoUrl: { type: "string", format: "uri", nullable: true },
} };
const comment = { type: "object", properties: {
  id: { type: "string" }, author, content: { type: "string" },
  createdAt: { type: "string", format: "date-time" },
} };
const memory = { type: "object", properties: {
  id: { type: "string" }, author, note: { type: "string", nullable: true },
  photoUrl: { type: "string", nullable: true }, createdAt: { type: "string", format: "date-time" },
  reactionCount: { type: "integer" }, hasReacted: { type: "boolean", description: "Whether the signed-in student has reacted; preserved across refreshes." }, comments: { type: "array", items: comment },
} };
const common = {
  "400": { description: "Invalid ID or body" }, "401": { description: "Authentication required" },
  "403": { description: "Verified student role required" },
  "404": { description: "Outing or Memory not visible (including deleted host, removal, blocks and audience)" },
};

export const memoryOpenApiPaths = {
  "/api/outings/memories/notifications": {
    get: {
      tags: ["Memories"], summary: "Recent comments and loves on my memories",
      description: "Up to 100 current interactions, newest first. Excludes self-interactions, deleted actors, mutual blocks and inaccessible outings. Removed comments/reactions disappear. Historical reactions with unknown creation dates are excluded. Read history is synchronized per account through /api/notifications/read-state; five-minute dismissal survives refresh and changing browsers.",
      security: [{ cookieAuth: [] }],
      responses: {
        "200": { description: "Memory notifications", content: { "application/json": { schema: {
          type: "object", properties: { notifications: { type: "array", items: {
            type: "object", properties: {
              id: { type: "string" }, kind: { type: "string", enum: ["memory_love", "memory_comment"] },
              title: { type: "string" }, detail: { type: "string" }, href: { type: "string" },
              date: { type: "string", format: "date-time" },
            },
          } } },
        } } } },
        "401": common["401"], "403": common["403"],
      },
    },
  },
  "/api/outings/{outingId}/memories/{memoryId}": {
    patch: {
      tags: ["Memories"], summary: "Edit my Memory",
      description: "Only its student author may edit the note or photo URL, using the same validation as creation. The author can still edit when the outing is no longer publicly visible.",
      security: [{ cookieAuth: [] }], parameters: [outingId, memoryId],
      requestBody: { required: true, content: { "application/json": { schema: {
        type: "object", additionalProperties: false, properties: {
          note: { type: "string", maxLength: 2000, nullable: true },
          photoUrl: { type: "string", maxLength: 2048, format: "uri", nullable: true },
        },
      } } } },
      responses: { "200": { description: "Updated", content: { "application/json": { schema: memory } } }, ...common,
        "403": { description: "Wrong role or not the author" },
        "404": { description: "Memory not found under this outing" } },
    },
    delete: {
      tags: ["Memories"], summary: "Remove my Memory and its comments/reactions",
      description: "Only its student author may remove it; the author can still delete when the outing is no longer publicly visible. No staff delete privilege is granted.",
      security: [{ cookieAuth: [] }], parameters: [outingId, memoryId],
      responses: { "204": { description: "Removed" }, ...common,
        "403": { description: "Wrong role or not the author" },
        "404": { description: "Memory not found under this outing" } },
    },
  },
  "/api/outings/{outingId}/memories/{memoryId}/comments/{commentId}": {
    patch: {
      tags: ["Memories"], summary: "Edit my Memory comment",
      description: "Only the comment author may edit its content; outing and Memory IDs must match.",
      security: [{ cookieAuth: [] }], parameters: [outingId, memoryId,
        { name: "commentId", in: "path", required: true, schema: { type: "integer", minimum: 1 } }],
      requestBody: { required: true, content: { "application/json": { schema: {
        type: "object", required: ["content"], additionalProperties: false,
        properties: { content: { type: "string", minLength: 1, maxLength: 2000 } },
      } } } },
      responses: { "200": { description: "Updated comment", content: { "application/json": { schema: comment } } }, ...common,
        "403": { description: "Wrong role or not the comment author" },
        "404": { description: "Comment not found under this Memory and outing" } },
    },
    delete: {
      tags: ["Memories"], summary: "Remove my Memory comment",
      description: "Only its student author may remove it; outing and Memory IDs must match.",
      security: [{ cookieAuth: [] }], parameters: [outingId, memoryId,
        { name: "commentId", in: "path", required: true, schema: { type: "integer", minimum: 1 } }],
      responses: { "204": { description: "Removed" }, ...common,
        "403": { description: "Wrong role or not the comment author" },
        "404": { description: "Comment not found under this Memory and outing" } },
    },
  },
  "/api/outings/{outingId}/memories": {
    get: {
      tags: ["Memories"], summary: "List memories and comments for a visible outing",
      description: "Verified students with access to outing detail may read. Deleted authors have no ID or identifying fields; their reactions remain in counts. Hidden parents reveal nothing.",
      security: [{ cookieAuth: [] }], parameters: [outingId],
      responses: { "200": { description: "Memories", content: { "application/json": {
        schema: { type: "object", properties: { memories: { type: "array", items: memory } } },
      } } }, ...common },
    },
    post: {
      tags: ["Memories"], summary: "Add a Memory after an outing ends",
      description: "Only its host or a student with accepted participation and attended attendance may contribute. One Memory has a note and/or one HTTPS photo URL. An existing student outing image upload can supply the URL.",
      security: [{ cookieAuth: [] }], parameters: [outingId],
      requestBody: { required: true, content: { "application/json": { schema: {
        type: "object", additionalProperties: false, properties: {
          note: { type: "string", maxLength: 2000, nullable: true },
          photoUrl: { type: "string", maxLength: 2048, format: "uri", nullable: true },
        },
      } } } },
      responses: { "201": { description: "Created", content: { "application/json": { schema: memory } } },
        ...common, "403": { description: "Not an eligible host/attended participant or role forbidden" },
        "409": { description: "Outing has not ended or was cancelled" } },
    },
  },
  "/api/outings/{outingId}/memories/{memoryId}/comments": {
    post: {
      tags: ["Memories"], summary: "Comment on a visible Memory",
      description: "Any verified student who can view the parent outing may comment; only matching outing/Memory pairs are accepted.",
      security: [{ cookieAuth: [] }], parameters: [outingId, memoryId],
      requestBody: { required: true, content: { "application/json": { schema: {
        type: "object", required: ["content"], additionalProperties: false,
        properties: { content: { type: "string", minLength: 1, maxLength: 2000 } },
      } } } },
      responses: { "201": { description: "Comment created", content: { "application/json": { schema: comment } } }, ...common },
    },
  },
  "/api/outings/{outingId}/memories/{memoryId}/reaction": {
    put: {
      tags: ["Memories"], summary: "React to a visible Memory (idempotent)",
      description: "Any verified student who can view the parent outing may react once. Repeating PUT does not duplicate a reaction.",
      security: [{ cookieAuth: [] }], parameters: [outingId, memoryId],
      responses: { "200": { description: "Aggregate", content: { "application/json": {
        schema: { type: "object", properties: { reactionCount: { type: "integer" }, hasReacted: { type: "boolean" } } },
      } } }, ...common },
    },
    delete: {
      tags: ["Memories"], summary: "Remove own reaction (idempotent)",
      security: [{ cookieAuth: [] }], parameters: [outingId, memoryId],
      responses: { "200": { description: "Aggregate", content: { "application/json": {
        schema: { type: "object", properties: { reactionCount: { type: "integer" }, hasReacted: { type: "boolean" } } },
      } } }, ...common },
    },
  },
};
