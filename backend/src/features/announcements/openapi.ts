const jsonContent = (schema: object) => ({
  content: { "application/json": { schema } },
});

const errorResponse = (description: string) => ({
  description,
  ...jsonContent({ $ref: "#/components/schemas/ErrorResponse" }),
});

const announcementEnvelope = jsonContent({
  type: "object",
  required: ["announcement"],
  properties: {
    announcement: { $ref: "#/components/schemas/Announcement" },
  },
});

const organizerErrors = {
  "401": errorResponse("Authentication required"),
  "403": errorResponse("Verified organizer account required"),
  "404": errorResponse("Owned announcement does not exist"),
};

const idPathParameter = {
  in: "path",
  name: "id",
  required: true,
  schema: { type: "integer", minimum: 1 },
} as const;

const transitionOperation = (summary: string, description: string) => ({
  tags: ["Organizer announcements"],
  summary,
  security: [{ cookieAuth: [] }],
  responses: {
    "200": { description, ...announcementEnvelope },
    ...organizerErrors,
    "409": errorResponse("Announcement is not in the required lifecycle state"),
  },
});

const announcementFields = {
  imageUrl: { type: "string", format: "uri", nullable: true, maxLength: 2048, description: "HTTPS cover URL. Omit on update to preserve the image; null removes it." },
  title: { type: "string", minLength: 1, maxLength: 200 },
  description: { type: "string", minLength: 1, maxLength: 10_000 },
  category: { type: "string", minLength: 1, maxLength: 80 },
  locationOrLink: { type: "string", nullable: true, maxLength: 2000 },
  registrationLink: { type: "string", nullable: true, maxLength: 2000 },
  offerDetails: { type: "string", nullable: true, maxLength: 10_000 },
  promoCode: { type: "string", nullable: true, maxLength: 100 },
  publishStartAt: { type: "string", format: "date-time" },
  publishEndAt: { type: "string", format: "date-time" },
} as const;

export const announcementOpenApiSchemas = {
  Announcement: {
    type: "object",
    required: [
      "imageUrl",
      "saveCount",
      "id",
      "organizationId",
      "title",
      "description",
      "category",
      "publishStartAt",
      "publishEndAt",
      "lifecycleState",
      "createdAt",
      "updatedAt",
    ],
    properties: {
      id: { type: "string", readOnly: true },
      organizationId: { type: "string", readOnly: true },
      saveCount: { type: "integer", minimum: 0, readOnly: true, description: "Current saves by all students." },
      ...announcementFields,
      lifecycleState: {
        type: "string",
        enum: ["draft", "published", "closed", "withdrawn"],
        readOnly: true,
      },
      createdAt: { type: "string", format: "date-time", readOnly: true },
      updatedAt: { type: "string", format: "date-time", readOnly: true },
    },
  },
  AnnouncementCreate: {
    type: "object",
    additionalProperties: false,
    required: [
      "title",
      "description",
      "category",
      "publishStartAt",
      "publishEndAt",
    ],
    properties: announcementFields,
  },
  AnnouncementUpdate: {
    type: "object",
    additionalProperties: false,
    minProperties: 1,
    properties: announcementFields,
  },
  StudentAnnouncement: {
    type: "object",
    required: [
      "imageUrl",
      "id",
      "organization",
      "title",
      "description",
      "category",
      "publishStartAt",
      "publishEndAt",
      "isSaved",
      "savedCount",
      "savedAt",
    ],
    properties: {
      id: { type: "string" },
      organization: {
        type: "object",
        required: ["id", "name"],
        properties: {
          id: { type: "string" },
          name: { type: "string" },
        },
      },
      ...announcementFields,
      isSaved: { type: "boolean" },
      savedCount: {
        type: "integer",
        minimum: 0,
        description: "Total current saves across all students, independent of isSaved.",
      },
      savedAt: {
        type: "string",
        format: "date-time",
        nullable: true,
      },
    },
  },
  SavedAnnouncement: {
    type: "object",
    required: [
      "imageUrl",
      "id",
      "organization",
      "title",
      "description",
      "category",
      "publishStartAt",
      "publishEndAt",
      "savedAt",
    ],
    properties: {
      id: { type: "string" },
      organization: {
        type: "object",
        required: ["id", "name"],
        properties: {
          id: { type: "string" },
          name: { type: "string" },
        },
      },
      ...announcementFields,
      savedAt: { type: "string", format: "date-time" },
    },
  },
} as const;

export const announcementOpenApiPaths = {
  "/api/organizer/announcements/statistics": {
    get: {
      tags: ["Organizer announcements"],
      summary: "Statistics across all non-deleted announcements owned by the signed-in organizer",
      description: "totalSaves counts current saved records, including closed, expired and withdrawn announcements; deleted announcements are excluded. publishedAnnouncements counts only currently live published announcements.",
      security: [{ cookieAuth: [] }],
      responses: {
        "200": { description: "Organizer statistics", ...jsonContent({
          type: "object", required: ["totalAnnouncements", "totalSaves", "publishedAnnouncements"],
          properties: {
            totalAnnouncements: { type: "integer", minimum: 0 },
            totalSaves: { type: "integer", minimum: 0 },
            publishedAnnouncements: { type: "integer", minimum: 0 },
          },
        }) },
        "401": organizerErrors["401"], "403": organizerErrors["403"],
      },
    },
  },
  "/api/organizer/announcements/image": {
    post: {
      tags: ["Organizer announcements"],
      summary: "Upload an announcement cover image",
      description: "JPEG, PNG or WebP; maximum 5 MB. Upload first, then send the returned imageUrl in announcement create/edit. Does not create an announcement.",
      security: [{ cookieAuth: [] }],
      requestBody: { required: true, content: { "multipart/form-data": { schema: {
        type: "object", required: ["image"], properties: { image: { type: "string", format: "binary" } },
      } } } },
      responses: {
        "201": { description: "Image uploaded", ...jsonContent({ type: "object", required: ["imageUrl"], properties: { imageUrl: { type: "string", format: "uri" } } }) },
        "400": errorResponse("IMAGE_REQUIRED, INVALID_IMAGE_TYPE, IMAGE_TOO_LARGE or INVALID_IMAGE_UPLOAD"),
        "401": organizerErrors["401"], "403": organizerErrors["403"],
        "409": errorResponse("ORGANIZATION_REQUIRED"),
        "502": errorResponse("IMAGE_UPLOAD_FAILED"),
        "503": errorResponse("IMAGE_STORAGE_UNAVAILABLE"),
      },
    },
  },
  "/api/organizer/announcements": {
    get: {
      tags: ["Organizer announcements"],
      summary: "List the signed-in organizer's announcements",
      security: [{ cookieAuth: [] }],
      parameters: [
        {
          in: "query",
          name: "state",
          schema: {
            type: "string",
            enum: ["draft", "published", "closed", "withdrawn"],
          },
        },
      ],
      responses: {
        "200": {
          description: "Announcement list",
          ...jsonContent({
            type: "object",
            required: ["announcements", "totalSaves"],
            properties: {
              totalSaves: { type: "integer", minimum: 0, description: "Current saves across all owned non-deleted announcements, independent of the state filter." },
              announcements: {
                type: "array",
                items: { $ref: "#/components/schemas/Announcement" },
              },
            },
          }),
        },
        "400": errorResponse("State filter is invalid"),
        ...organizerErrors,
      },
    },
    post: {
      tags: ["Organizer announcements"],
      summary: "Create a draft announcement",
      security: [{ cookieAuth: [] }],
      requestBody: {
        required: true,
        ...jsonContent({ $ref: "#/components/schemas/AnnouncementCreate" }),
      },
      responses: {
        "201": { description: "Draft created", ...announcementEnvelope },
        "400": errorResponse("Announcement fields are invalid"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Verified organizer account required"),
        "409": errorResponse("Organizer must create an organization first"),
      },
    },
  },
  "/api/organizer/announcements/{id}": {
    parameters: [
      idPathParameter,
    ],
    get: {
      tags: ["Organizer announcements"],
      summary: "Get an owned announcement",
      security: [{ cookieAuth: [] }],
      responses: {
        "200": { description: "Announcement details", ...announcementEnvelope },
        ...organizerErrors,
      },
    },
    patch: {
      tags: ["Organizer announcements"],
      summary: "Edit a draft or published announcement",
      security: [{ cookieAuth: [] }],
      requestBody: {
        required: true,
        ...jsonContent({ $ref: "#/components/schemas/AnnouncementUpdate" }),
      },
      responses: {
        "200": { description: "Announcement updated", ...announcementEnvelope },
        "400": errorResponse("Announcement fields are invalid"),
        ...organizerErrors,
        "409": errorResponse("Announcement is no longer editable"),
      },
    },
    delete: {
      tags: ["Organizer announcements"],
      summary: "Soft-delete an owned announcement",
      security: [{ cookieAuth: [] }],
      responses: {
        "204": { description: "Announcement deleted" },
        ...organizerErrors,
        "409": errorResponse("Announcement changed during deletion"),
      },
    },
  },
  "/api/organizer/announcements/{id}/publish": {
    parameters: [idPathParameter],
    post: transitionOperation("Publish a draft announcement", "Announcement published"),
  },
  "/api/organizer/announcements/{id}/close": {
    parameters: [idPathParameter],
    post: transitionOperation("Close a published announcement", "Announcement closed"),
  },
  "/api/organizer/announcements/{id}/withdraw": {
    parameters: [idPathParameter],
    post: transitionOperation(
      "Withdraw a published announcement",
      "Announcement withdrawn",
    ),
  },
  "/api/announcements/saved": {
    get: {
      tags: ["Saved announcements"],
      summary: "List the signed-in student's saved active announcements",
      description: "Excludes announcements whose organizer account was deleted; saved records remain stored.",
      security: [{ cookieAuth: [] }],
      responses: {
        "200": {
          description: "Saved announcements currently available to the student",
          ...jsonContent({
            type: "object",
            required: ["announcements"],
            properties: {
              announcements: {
                type: "array",
                items: { $ref: "#/components/schemas/SavedAnnouncement" },
              },
            },
          }),
        },
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Verified student account required"),
      },
    },
  },
  "/api/announcements": {
    get: {
      tags: ["Student announcements"],
      summary: "Browse currently active published announcements",
      description: "Excludes announcements whose organizer account was deleted. Use sort=most_saved&limit=3 for the hottest sidebar. Ranking counts all current saves, including zero-save announcements; ties use publishStartAt descending then ID descending. Filters apply before ranking. Without sort or limit, the existing newest-first, unbounded list is preserved.",
      security: [{ cookieAuth: [] }],
      parameters: [
        {
          in: "query",
          name: "sort",
          schema: { type: "string", enum: ["newest", "most_saved"], default: "newest" },
        },
        {
          in: "query",
          name: "limit",
          schema: { type: "integer", minimum: 1, maximum: 100 },
          description: "Optional maximum number of announcements to return.",
        },
        {
          in: "query",
          name: "search",
          schema: { type: "string", minLength: 1, maxLength: 200 },
          description: "Search title, description, or organization name",
        },
        {
          in: "query",
          name: "category",
          schema: { type: "string", minLength: 1, maxLength: 80 },
        },
        {
          in: "query",
          name: "organizationId",
          schema: { type: "integer", minimum: 1 },
        },
      ],
      responses: {
        "200": {
          description: "Visible announcements with the current student's saved state",
          ...jsonContent({
            type: "object",
            required: ["announcements"],
            properties: {
              announcements: {
                type: "array",
                items: { $ref: "#/components/schemas/StudentAnnouncement" },
              },
            },
          }),
        },
        "400": errorResponse("A browse filter is invalid"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Verified student account required"),
      },
    },
  },
  "/api/announcements/{id}": {
    parameters: [idPathParameter],
    get: {
      tags: ["Student announcements"],
      summary: "Get one currently active published announcement",
      description: "Unavailable by ID when the organizer account was deleted.",
      security: [{ cookieAuth: [] }],
      responses: {
        "200": {
          description: "Visible announcement",
          ...jsonContent({
            type: "object",
            required: ["announcement"],
            properties: {
              announcement: {
                $ref: "#/components/schemas/StudentAnnouncement",
              },
            },
          }),
        },
        "400": errorResponse("Announcement ID is invalid"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Verified student account required"),
        "404": errorResponse("Announcement is not currently available"),
      },
    },
  },
  "/api/announcements/{id}/save": {
    parameters: [idPathParameter],
    put: {
      tags: ["Saved announcements"],
      summary: "Save an active announcement",
      description: "Idempotent: saving an already saved announcement succeeds. Announcements owned by deleted accounts cannot be saved.",
      security: [{ cookieAuth: [] }],
      responses: {
        "200": {
          description: "Announcement saved",
          ...jsonContent({
            type: "object",
            required: ["announcementId", "savedAt"],
            properties: {
              announcementId: { type: "string" },
              savedAt: { type: "string", format: "date-time" },
            },
          }),
        },
        "400": errorResponse("Announcement ID is invalid"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Verified student account required"),
        "404": errorResponse("Announcement is not currently available"),
      },
    },
    delete: {
      tags: ["Saved announcements"],
      summary: "Remove an announcement from the student's saved list",
      description: "Idempotent: removing an announcement that is not saved succeeds.",
      security: [{ cookieAuth: [] }],
      responses: {
        "204": { description: "Announcement is not saved" },
        "400": errorResponse("Announcement ID is invalid"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Verified student account required"),
      },
    },
  },
} as const;
