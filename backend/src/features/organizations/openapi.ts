const jsonContent = (schema: object) => ({
  content: { "application/json": { schema } },
});

const errorResponse = (description: string) => ({
  description,
  ...jsonContent({ $ref: "#/components/schemas/ErrorResponse" }),
});

const organizationEnvelope = jsonContent({
  type: "object",
  required: ["organization"],
  properties: {
    organization: { $ref: "#/components/schemas/Organization" },
  },
});

export const organizationOpenApiSchemas = {
  Organization: {
    type: "object",
    required: ["id", "organizationName", "organizationType"],
    properties: {
      id: { type: "string", readOnly: true },
      organizationName: { type: "string", maxLength: 200 },
      organizationType: { type: "string", maxLength: 80 },
      description: { type: "string", nullable: true, maxLength: 2000 },
      contactEmail: {
        type: "string",
        format: "email",
        nullable: true,
        maxLength: 254,
      },
      contactPhone: { type: "string", nullable: true, maxLength: 40 },
      logoUrl: { type: "string", nullable: true, maxLength: 500 },
    },
  },
  OrganizationCreate: {
    type: "object",
    additionalProperties: false,
    required: ["organizationName", "organizationType"],
    properties: {
      organizationName: { type: "string", minLength: 1, maxLength: 200 },
      organizationType: { type: "string", minLength: 1, maxLength: 80 },
      description: { type: "string", nullable: true, maxLength: 2000 },
      contactEmail: {
        type: "string",
        format: "email",
        nullable: true,
        maxLength: 254,
      },
      contactPhone: { type: "string", nullable: true, maxLength: 40 },
      logoUrl: { type: "string", nullable: true, maxLength: 500 },
    },
  },
  OrganizationUpdate: {
    type: "object",
    additionalProperties: false,
    minProperties: 1,
    properties: {
      organizationName: { type: "string", minLength: 1, maxLength: 200 },
      organizationType: { type: "string", minLength: 1, maxLength: 80 },
      description: { type: "string", nullable: true, maxLength: 2000 },
      contactEmail: {
        type: "string",
        format: "email",
        nullable: true,
        maxLength: 254,
      },
      contactPhone: { type: "string", nullable: true, maxLength: 40 },
    },
  },
} as const;

export const organizationOpenApiPaths = {
  "/api/organizations/me": {
    get: {
      tags: ["Organizations"],
      summary: "Get the signed-in organizer's organization",
      security: [{ cookieAuth: [] }],
      responses: {
        "200": { description: "Organization profile", ...organizationEnvelope },
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Organizer account required"),
        "404": errorResponse("Organization profile does not exist"),
      },
    },
    post: {
      tags: ["Organizations"],
      summary: "Create the signed-in organizer's organization",
      security: [{ cookieAuth: [] }],
      requestBody: {
        required: true,
        ...jsonContent({ $ref: "#/components/schemas/OrganizationCreate" }),
      },
      responses: {
        "201": { description: "Organization created", ...organizationEnvelope },
        "400": errorResponse("Organization fields are invalid"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Verified organizer account required"),
        "409": errorResponse("Organizer already has an organization"),
      },
    },
    patch: {
      tags: ["Organizations"],
      summary: "Update the signed-in organizer's organization",
      security: [{ cookieAuth: [] }],
      requestBody: {
        required: true,
        ...jsonContent({ $ref: "#/components/schemas/OrganizationUpdate" }),
      },
      responses: {
        "200": { description: "Organization updated", ...organizationEnvelope },
        "400": errorResponse("Organization fields are invalid"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Verified organizer account required"),
        "404": errorResponse("Organization profile does not exist"),
      },
    },
  },
  "/api/organizations/me/logo": {
    put: {
      tags: ["Organizations"],
      summary: "Upload or replace the signed-in organizer's logo",
      description:
        "Cloudinary-backed multipart upload. Create the organization first. Accepts PNG, JPEG or WebP up to 2 MB.",
      security: [{ cookieAuth: [] }],
      requestBody: {
        required: true,
        content: {
          "multipart/form-data": {
            schema: {
              type: "object",
              required: ["logo"],
              properties: {
                logo: { type: "string", format: "binary" },
              },
            },
          },
        },
      },
      responses: {
        "200": {
          description: "Logo uploaded",
          ...jsonContent({
            type: "object",
            required: ["logoUrl"],
            properties: {
              logoUrl: { type: "string", format: "uri" },
            },
          }),
        },
        "400": errorResponse("Logo is absent, too large, or has an unsupported type"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Verified organizer required"),
        "409": errorResponse("Create the organization first"),
        "503": errorResponse("Cloudinary is unavailable or not configured"),
      },
    },
    delete: {
      tags: ["Organizations"],
      summary: "Remove the signed-in organizer's logo",
      security: [{ cookieAuth: [] }],
      responses: {
        "204": { description: "Logo removed or already absent" },
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Verified organizer required"),
        "404": errorResponse("Organization profile does not exist"),
        "503": errorResponse("Cloudinary is unavailable or not configured"),
      },
    },
  },
} as const;
