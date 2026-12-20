const outingId = { name: "outingId", in: "path", required: true, schema: { type: "integer", minimum: 1 } };
const reviewId = { name: "reviewId", in: "path", required: true, schema: { type: "integer", minimum: 1 } };
const review = {
  type: "object",
  properties: {
    id: { type: "string" },
    author: {
      type: "object",
      properties: { id: { type: "string", nullable: true }, fullName: { type: "string" } },
    },
    rating: { type: "integer", minimum: 1, maximum: 5 },
    comment: { type: "string", nullable: true },
    createdAt: { type: "string", format: "date-time" },
  },
};

export const reviewOpenApiPaths = {
  "/api/outings/reviews/notifications": {
    get: {
      tags: ["Reviews"],
      summary: "List new outing ratings received by the signed-in host",
      security: [{ cookieAuth: [] }],
      responses: {
        "200": { description: "Latest 100 rating alerts for ended outings, excluding blocked or deleted authors" },
        "401": { description: "Authentication required" },
        "403": { description: "Student role and verified email required" },
      },
    },
  },
  "/api/outings/{outingId}/reviews": {
    get: {
      tags: ["Reviews"],
      summary: "List reviews for a visible outing",
      description: "Verified students can read reviews only where outing detail is visible (including block, audience and deleted-host rules). Deleted authors remain as 'Deleted account', with no author ID. No private venue/contact fields are returned.",
      security: [{ cookieAuth: [] }],
      parameters: [outingId],
      responses: {
        "200": { description: "Reviews and signed-in student's eligibility", content: { "application/json": { schema: { type: "object", properties: { canReview: { type: "boolean" }, reviews: { type: "array", items: review } } } } } },
        "401": { description: "Authentication required" },
        "403": { description: "Student role and verified email required" },
        "404": { description: "Outing not visible" },
      },
    },
    post: {
      tags: ["Reviews"],
      summary: "Review an ended outing once",
      description: "After the end time, a non-host student with accepted participation and attended attendance may review a visible, non-cancelled outing. Host completion is not required. One review per student per outing.",
      security: [{ cookieAuth: [] }],
      parameters: [outingId],
      requestBody: {
        required: true,
        content: { "application/json": { schema: { type: "object", required: ["rating"], additionalProperties: false, properties: {
          rating: { type: "integer", minimum: 1, maximum: 5 },
          comment: { type: "string", nullable: true, maxLength: 2000 },
        } } } },
      },
      responses: {
        "201": { description: "Review created", content: { "application/json": { schema: review } } },
        "400": { description: "Invalid rating, comment or outing ID" },
        "401": { description: "Authentication required" },
        "403": { description: "Role/email/attendance not eligible" },
        "404": { description: "Outing not visible" },
        "409": { description: "Outing has not ended or review already exists" },
      },
    },
  },
  "/api/outings/{outingId}/reviews/{reviewId}": {
    patch: {
      tags: ["Reviews"],
      summary: "Edit my review for an outing",
      description: "Only the student who wrote the review may edit it. Uses the same rating and optional comment validation as creation.",
      security: [{ cookieAuth: [] }],
      parameters: [outingId, reviewId],
      requestBody: {
        required: true,
        content: { "application/json": { schema: { type: "object", required: ["rating"], additionalProperties: false, properties: {
          rating: { type: "integer", minimum: 1, maximum: 5 },
          comment: { type: "string", nullable: true, maxLength: 2000 },
        } } } },
      },
      responses: {
        "200": { description: "Review updated", content: { "application/json": { schema: review } } },
        "400": { description: "Invalid rating, comment or ID" },
        "401": { description: "Authentication required" },
        "403": { description: "Student role or email unverified, or not the review author" },
        "404": { description: "Review not found under this outing" },
      },
    },
    delete: {
      tags: ["Reviews"],
      summary: "Delete my review for an outing",
      description: "Only the student who wrote the review may delete it.",
      security: [{ cookieAuth: [] }],
      parameters: [outingId, reviewId],
      responses: {
        "204": { description: "Review deleted" },
        "400": { description: "Invalid ID" },
        "401": { description: "Authentication required" },
        "403": { description: "Student role or email unverified, or not the review author" },
        "404": { description: "Review not found under this outing" },
      },
    },
  },
};
