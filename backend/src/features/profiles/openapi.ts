const jsonContent = (schema: object) => ({
  content: { "application/json": { schema } },
});

const errorResponse = (description: string) => ({
  description,
  ...jsonContent({ $ref: "#/components/schemas/ErrorResponse" }),
});

export const profileOpenApiSchemas = {
  OwnProfile: {
    type: "object",
    required: ["id", "fullName", "profilePhotoUrl", "email", "role", "gender", "contact", "academicYear"],
    properties: {
      id: { type: "string" },
      fullName: { type: "string" },
      profilePhotoUrl: { type: "string", format: "uri", nullable: true, readOnly: true },
      email: { type: "string", format: "email", readOnly: true },
      role: { type: "string", readOnly: true },
      gender: {
        type: "string",
        enum: ["female", "male"],
      },
      contact: { type: "string" },
      academicYear: {
        type: "integer",
        nullable: true,
        minimum: 0,
        maximum: 5,
      },
    },
  },
  OwnProfileUpdate: {
    type: "object",
    minProperties: 1,
    additionalProperties: false,
    properties: {
      fullName: { type: "string", minLength: 2, maxLength: 150 },
      gender: {
        type: "string",
        enum: ["female", "male"],
      },
      contact: { type: "string" },
      academicYear: {
        type: "integer",
        minimum: 0,
        maximum: 5,
        description: "Students only",
      },
    },
  },
} as const;

export const profileOpenApiPaths = {
  "/api/profile/me/photo": {
    put: {
      tags: ["Profile"], summary: "Upload or replace my optional profile photo",
      description: "Authenticated verified user; JPEG, PNG or WebP, maximum 2 MB. The server stores the photo in Cloudinary and saves only its URL.",
      security: [{ cookieAuth: [] }],
      requestBody: { required: true, content: { "multipart/form-data": { schema: {
        type: "object", required: ["photo"], properties: { photo: { type: "string", format: "binary" } },
      } } } },
      responses: {
        "200": { description: "Saved photo URL", ...jsonContent({ type: "object", required: ["profilePhotoUrl"], properties: {
          profilePhotoUrl: { type: "string", format: "uri" },
        } }) },
        "400": errorResponse("Missing or invalid image"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Verified account required"),
        "503": errorResponse("Photo storage unavailable or upload failed"),
      },
    },
    delete: {
      tags: ["Profile"], summary: "Remove my profile photo",
      description: "Idempotent. Initials are shown after removal; this does not affect organization logos or outing images.",
      security: [{ cookieAuth: [] }],
      responses: {
        "204": { description: "Photo removed or already absent" },
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Verified account required"),
        "503": errorResponse("Photo storage unavailable or removal failed"),
      },
    },
  },
  "/api/profile/me": {
    get: {
      tags: ["Profile"],
      summary: "Get the signed-in user's editable profile",
      security: [{ cookieAuth: [] }],
      responses: {
        "200": {
          description: "Current profile",
          ...jsonContent({
            type: "object",
            required: ["profile"],
            properties: {
              profile: { $ref: "#/components/schemas/OwnProfile" },
            },
          }),
        },
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Account is not active"),
      },
    },
    patch: {
      tags: ["Profile"],
      summary: "Update the signed-in user's profile",
      description: "Updates supplied fields only; student academicYear is optional and student-only. The server validates the request and calls the PostgreSQL profile-update procedure.",
      security: [{ cookieAuth: [] }],
      requestBody: {
        required: true,
        ...jsonContent({ $ref: "#/components/schemas/OwnProfileUpdate" }),
      },
      responses: {
        "200": {
          description: "Updated profile",
          ...jsonContent({
            type: "object",
            required: ["profile"],
            properties: {
              profile: { $ref: "#/components/schemas/OwnProfile" },
            },
          }),
        },
        "400": errorResponse("Profile fields are invalid"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Account is not active"),
      },
    },
  },
  "/api/profile/me/interests": {
    get: {
      tags: ["Profile"],
      summary: "Get the signed-in student's selected interest IDs",
      security: [{ cookieAuth: [] }],
      responses: {
        "200": {
          description: "Selected interests",
          ...jsonContent({
            type: "object",
            required: ["interestIds"],
            properties: {
              interestIds: {
                type: "array",
                items: { type: "string" },
              },
            },
          }),
        },
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Verified student account required"),
      },
    },
    put: {
      tags: ["Profile"],
      summary: "Replace the signed-in student's selected interests",
      description: "Inactive interests cannot be newly selected; previously selected inactive IDs may be kept while editing other selections.",
      security: [{ cookieAuth: [] }],
      requestBody: {
        required: true,
        ...jsonContent({
          type: "object",
          required: ["interestIds"],
          properties: {
            interestIds: {
              type: "array",
              minItems: 1,
              uniqueItems: true,
              items: { type: "integer", minimum: 1 },
            },
          },
        }),
      },
      responses: {
        "200": { description: "Interests saved and onboarding completed" },
        "400": errorResponse("Interest selection is invalid"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Verified student account required"),
        "409": errorResponse("New interest is inactive"),
      },
    },
  },
} as const;
