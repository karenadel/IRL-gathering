const jsonContent = (schema: object) => ({
  content: { "application/json": { schema } },
});

const errorResponse = (description: string) => ({
  description,
  ...jsonContent({ $ref: "#/components/schemas/ErrorResponse" }),
});

export const catalogOpenApiSchemas = {
  Interest: {
    type: "object",
    required: ["id", "name", "category", "isCustom", "canDelete"],
    properties: {
      id: { type: "string" },
      name: { type: "string" },
      category: { type: "string", nullable: true },
      isCustom: { type: "boolean" },
      canDelete: { type: "boolean" },
    },
  },
  Venue: {
    type: "object",
    required: ["id", "name", "generalArea", "address", "locationLink"],
    properties: {
      id: { type: "string" },
      name: { type: "string" },
      generalArea: { type: "string", nullable: true },
      address: { type: "string" },
      locationLink: { type: "string", nullable: true },
    },
  },
  VenueSummary: {
    type: "object",
    required: ["id", "name", "generalArea"],
    properties: {
      id: { type: "string" },
      name: { type: "string" },
      generalArea: { type: "string", nullable: true },
    },
  },
} as const;

const venueCollectionPath = (roles: string, listSchema: string) => ({
  get: {
    tags: ["Catalog"],
    summary: `Search venues (${roles})`,
    security: [{ cookieAuth: [] }],
    parameters: [
      {
        in: "query",
        name: "search",
        schema: { type: "string" },
      },
    ],
    responses: {
      "200": {
        description: "Matching venues",
        ...jsonContent({
          type: "object",
          required: ["venues"],
          properties: {
            venues: {
              type: "array",
              items: { $ref: listSchema },
            },
          },
        }),
      },
      "401": errorResponse("Authentication required"),
      "403": errorResponse("Role not allowed"),
    },
  },
  post: {
    tags: ["Catalog"],
    summary: `Create a venue (${roles})`,
    description:
      roles === "administrator"
        ? "Records the administrator as creator and the shared venue creation date; historical admin venues may have an unknown (null) date."
        : "Records the student as creator and the shared venue creation date.",
    security: [{ cookieAuth: [] }],
    requestBody: {
      required: true,
      ...jsonContent({
        type: "object",
        required: ["name", "address"],
        properties: {
          name: { type: "string" },
          generalArea: { type: "string" },
          address: { type: "string" },
          locationLink: { type: "string", nullable: true },
        },
      }),
    },
    responses: {
      "201": {
        description: "Venue created",
        ...jsonContent({ $ref: "#/components/schemas/Venue" }),
      },
      "400": errorResponse("Venue is invalid"),
      "401": errorResponse("Authentication required"),
      "403": errorResponse("Role not allowed"),
      "409": errorResponse("Venue already exists"),
    },
  },
});

export const catalogOpenApiPaths = {
  "/api/interests": {
    get: {
      tags: ["Catalog"],
      summary: "List selectable interests",
      description:
        "Returns an object containing the interests array. There is no interest approval status.",
      security: [{ cookieAuth: [] }],
      responses: {
        "200": {
          description: "Interest catalog",
          ...jsonContent({
            type: "object",
            required: ["interests"],
            properties: {
              interests: {
                type: "array",
                items: { $ref: "#/components/schemas/Interest" },
              },
            },
          }),
        },
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Verified student or administrator required"),
      },
    },
  },
  "/api/interests/custom": {
    post: {
      tags: ["Catalog"],
      summary: "Create a custom student interest",
      security: [{ cookieAuth: [] }],
      requestBody: {
        required: true,
        ...jsonContent({
          type: "object",
          required: ["name"],
          properties: {
            name: { type: "string", minLength: 2, maxLength: 100 },
            category: { type: "string", maxLength: 100 },
          },
        }),
      },
      responses: {
        "201": { description: "Custom interest created" },
        "400": errorResponse("Interest is invalid"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Verified student required"),
        "409": errorResponse("Interest already exists"),
      },
    },
  },
  "/api/admin/interests": {
    post: {
      tags: ["Catalog"],
      summary: "Create an official interest (verified administrator)",
      description: "Creates an official interest linked to the signed-in administrator. A duplicate name ignoring case and surrounding whitespace, whether custom or official, returns 409. No approval step.",
      security: [{ cookieAuth: [] }],
      requestBody: {
        required: true,
        ...jsonContent({
          type: "object",
          additionalProperties: false,
          required: ["name"],
          properties: {
            name: { type: "string", minLength: 2, maxLength: 100 },
            category: { type: "string", maxLength: 100 },
          },
        }),
      },
      responses: {
        "201": { description: "Official interest created", ...jsonContent({ $ref: "#/components/schemas/Interest" }) },
        "400": errorResponse("Invalid name, category or extra fields"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Verified administrator required"),
        "409": errorResponse("Interest name already exists"),
      },
    },
  },
  "/api/admin/interests/{id}": {
    delete: {
      tags: ["Catalog"],
      summary: "Delete an unused official interest",
      description: "Verified administrator only. Student-created custom interests remain under their creator's control. An interest selected by any student or referenced by any outing cannot be deleted; history is preserved.",
      security: [{ cookieAuth: [] }],
      parameters: [{ in: "path", name: "id", required: true, schema: { type: "integer", minimum: 1 } }],
      responses: {
        "204": { description: "Official interest deleted" },
        "400": errorResponse("Invalid interest ID"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Verified administrator required or interest is student-created"),
        "404": errorResponse("Interest not found"),
        "409": errorResponse("Interest is in use"),
      },
    },
  },
  "/api/interests/custom/{interestId}": {
    delete: {
      tags: ["Catalog"],
      summary: "Delete an unused custom interest created by the signed-in student",
      security: [{ cookieAuth: [] }],
      parameters: [
        {
          in: "path",
          name: "interestId",
          required: true,
          schema: { type: "integer", minimum: 1 },
        },
      ],
      responses: {
        "204": { description: "Interest deleted" },
        "400": errorResponse("Interest ID is invalid"),
        "403": errorResponse("Student does not own this custom interest"),
        "404": errorResponse("Interest not found"),
        "409": errorResponse("Interest is in use"),
      },
    },
  },
  "/api/venues": venueCollectionPath(
    "verified student",
    "#/components/schemas/VenueSummary",
  ),
  "/api/admin/venues": venueCollectionPath(
    "administrator",
    "#/components/schemas/Venue",
  ),
  "/api/admin/venues/{id}": {
    delete: {
      tags: ["Catalog"],
      summary: "Delete a venue not used by any outing",
      description: "Administrator only. Outing history is preserved: a referenced venue cannot be deleted, even if the outing is cancelled or completed.",
      security: [{ cookieAuth: [] }],
      parameters: [{ in: "path", name: "id", required: true, schema: { type: "integer", minimum: 1 } }],
      responses: {
        "204": { description: "Venue deleted" },
        "400": errorResponse("Invalid venue ID"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Administrator required"),
        "404": errorResponse("Venue not found"),
        "409": errorResponse("Venue is used by an outing"),
      },
    },
  },
} as const;
