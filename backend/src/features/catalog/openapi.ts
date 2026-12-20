import { INTEREST_ICONS } from "./interest-icons";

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
    required: ["id", "name", "category", "isCustom", "canDelete", "isActive"],
    properties: {
      id: { type: "string" },
      name: { type: "string" },
      category: { type: "string", nullable: true },
      icon: { type: "string", nullable: true, description: "Optional saved interest emoji" },
      isCustom: { type: "boolean" },
      canDelete: { type: "boolean" },
      isActive: { type: "boolean", description: "False entries are kept for history, but unavailable for new selections" },
    },
  },
  Venue: {
    type: "object",
    required: ["id", "name", "generalArea", "address", "locationLink", "isActive"],
    properties: {
      id: { type: "string" },
      name: { type: "string" },
      generalArea: { type: "string", nullable: true },
      address: { type: "string" },
      locationLink: { type: "string", nullable: true },
      isActive: { type: "boolean" },
    },
  },
  VenueSummary: {
    type: "object",
    required: ["id", "name", "generalArea"],
    properties: {
      canEdit: { type: "boolean", description: "True only for an active, unused venue created by the signed-in student" },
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
      summary: "List active interests plus a student's previously selected inactive interests",
      description: "Returns an object containing the interests array; no approval status. Administrators see all, while students see active and previously selected inactive entries. Inactive entries cannot be newly selected.",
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
            icon: { type: "string", enum: [...INTEREST_ICONS], description: "Optional icon from the interest picker" },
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
    patch: {
      tags: ["Catalog"],
      summary: "Edit an interest",
      description: "Verified administrator only. Updates any provided name, category or icon. Duplicate names ignoring case return 409.",
      security: [{ cookieAuth: [] }],
      parameters: [{ in: "path", name: "id", required: true, schema: { type: "integer", minimum: 1 } }],
      requestBody: { required: true, ...jsonContent({ type: "object", additionalProperties: false,
        properties: {
          name: { type: "string", minLength: 2, maxLength: 100 },
          category: { type: "string", nullable: true, maxLength: 100 },
          icon: { type: "string", nullable: true, enum: [...INTEREST_ICONS, null] },
        } }) },
      responses: {
        "200": { description: "Updated interest", ...jsonContent({ $ref: "#/components/schemas/Interest" }) },
        "400": errorResponse("Invalid interest ID or body"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Verified administrator required"),
        "404": errorResponse("Interest not found"),
        "409": errorResponse("Interest name already exists"),
      },
    },
    delete: {
      tags: ["Catalog"],
      summary: "Delete an unused interest",
      description: "Verified administrator only. Interests referenced by student selections or outings return 409; deactivate them instead.",
      security: [{ cookieAuth: [] }],
      parameters: [{ in: "path", name: "id", required: true, schema: { type: "integer", minimum: 1 } }],
      responses: {
        "204": { description: "Interest deleted" },
        "400": errorResponse("Invalid interest ID"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Verified administrator required"),
        "404": errorResponse("Interest not found"),
        "409": errorResponse("Interest is in use"),
      },
    },
  },
  "/api/admin/interests/{id}/availability": {
    patch: {
      tags: ["Catalog"],
      summary: "Activate or deactivate any interest",
      description: "Verified administrator only. Official and student-created custom interests can be hidden from new selections without deleting existing student selections or outings.",
      security: [{ cookieAuth: [] }],
      parameters: [{ in: "path", name: "id", required: true, schema: { type: "integer", minimum: 1 } }],
      requestBody: { required: true, ...jsonContent({ type: "object", additionalProperties: false,
        required: ["isActive"], properties: { isActive: { type: "boolean" } } }) },
      responses: {
        "200": { description: "Updated interest", ...jsonContent({ $ref: "#/components/schemas/Interest" }) },
        "400": errorResponse("Invalid interest ID or body"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Verified administrator required"),
        "404": errorResponse("Interest not found"),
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
  "/api/venues/{venueId}": {
    get: {
      tags: ["Catalog"], summary: "Load your unused venue for editing",
      description: "Verified student only. Exact details are returned only to the creator, while the venue is active and unused by any outing.",
      security: [{ cookieAuth: [] }],
      parameters: [{ in: "path", name: "venueId", required: true, schema: { type: "integer", minimum: 1 } }],
      responses: {
        "200": { description: "Editable venue details: id, name, generalArea, address, locationLink, canEdit=true", ...jsonContent({ type: "object", properties: {
          id: { type: "string" }, name: { type: "string" }, generalArea: { type: "string", nullable: true },
          address: { type: "string" }, locationLink: { type: "string", nullable: true }, canEdit: { type: "boolean" },
        } }) },
        "400": errorResponse("Invalid venue ID"), "401": errorResponse("Authentication required"),
        "403": errorResponse("Verified student required or venue belongs to another creator"),
        "404": errorResponse("Venue not found"), "409": errorResponse("Venue is inactive or used by an outing"),
      },
    },
    patch: {
      tags: ["Catalog"], summary: "Edit your unused venue",
      description: "Verified student creator only. Full venue form; rejects changes once any outing uses this venue. Omitted optional fields are cleared.",
      security: [{ cookieAuth: [] }],
      parameters: [{ in: "path", name: "venueId", required: true, schema: { type: "integer", minimum: 1 } }],
      requestBody: { required: true, ...jsonContent({ type: "object", required: ["name", "address"], properties: {
        name: { type: "string", minLength: 1, maxLength: 150 }, generalArea: { type: "string", maxLength: 150 },
        address: { type: "string", minLength: 1, maxLength: 500 }, locationLink: { type: "string", maxLength: 2048 },
      } }) },
      responses: {
        "200": { description: "Saved venue details: id, name, generalArea, address, locationLink, canEdit=true" },
        "400": errorResponse("Invalid venue fields or location link"), "401": errorResponse("Authentication required"),
        "403": errorResponse("Verified student required or venue belongs to another creator"),
        "404": errorResponse("Venue not found"), "409": errorResponse("Venue is in use, inactive, or duplicates another venue"),
      },
    },
  },
  "/api/admin/venues/{id}": {
    patch: {
      tags: ["Catalog"],
      summary: "Edit a venue",
      description: "Administrator only. Reuses the create validation for name, area, address and location link and prevents duplicate name/address pairs excluding this venue.",
      security: [{ cookieAuth: [] }],
      parameters: [{ in: "path", name: "id", required: true, schema: { type: "integer", minimum: 1 } }],
      requestBody: { required: true, ...jsonContent({ type: "object", required: ["name", "address"],
        properties: {
          name: { type: "string", minLength: 1, maxLength: 150 },
          generalArea: { type: "string", nullable: true, maxLength: 150 },
          address: { type: "string", minLength: 1, maxLength: 500 },
          locationLink: { type: "string", nullable: true, maxLength: 2048 },
        } }) },
      responses: {
        "200": { description: "Updated venue", ...jsonContent({ $ref: "#/components/schemas/Venue" }) },
        "400": errorResponse("Invalid venue or location link"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Administrator required"),
        "404": errorResponse("Venue not found"),
        "409": errorResponse("A venue with this name and address already exists"),
      },
    },
    delete: {
      tags: ["Catalog"],
      summary: "Delete an unused venue",
      description: "Administrator only. Venues referenced by outings return 409; deactivate them instead.",
      security: [{ cookieAuth: [] }],
      parameters: [{ in: "path", name: "id", required: true, schema: { type: "integer", minimum: 1 } }],
      responses: {
        "204": { description: "Venue deleted" },
        "400": errorResponse("Invalid venue ID"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Administrator required"),
        "404": errorResponse("Venue not found"),
        "409": errorResponse("Venue is in use"),
      },
    },
  },
  "/api/admin/venues/{id}/availability": {
    patch: {
      tags: ["Catalog"],
      summary: "Activate or deactivate a venue",
      description: "Administrator only. Existing outings retain the venue, but new outings cannot use an inactive venue.",
      security: [{ cookieAuth: [] }],
      parameters: [{ in: "path", name: "id", required: true, schema: { type: "integer", minimum: 1 } }],
      requestBody: { required: true, ...jsonContent({ type: "object", additionalProperties: false,
        required: ["isActive"], properties: { isActive: { type: "boolean" } } }) },
      responses: {
        "200": { description: "Updated venue", ...jsonContent({ $ref: "#/components/schemas/Venue" }) },
        "400": errorResponse("Invalid venue ID or body"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Administrator required"),
        "404": errorResponse("Venue not found"),
      },
    },
  },
} as const;
