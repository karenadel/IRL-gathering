const jsonContent = (schema: object) => ({
  content: { "application/json": { schema } },
});

const errorResponse = (description: string) => ({
  description,
  ...jsonContent({ $ref: "#/components/schemas/ErrorResponse" }),
});

const outingId = {
  in: "path",
  name: "outingId",
  required: true,
  schema: { type: "integer", minimum: 1 },
};
const rideId = {
  in: "path",
  name: "rideId",
  required: true,
  schema: { type: "integer", minimum: 1 },
};
const studentId = {
  in: "path",
  name: "studentId",
  required: true,
  schema: { type: "integer", minimum: 1 },
};

const secured = {
  tags: ["Carpool"],
  security: [{ cookieAuth: [] }],
};

export const carpoolOpenApiSchemas = {
  MyCarpoolRide: {
    allOf: [
      { $ref: "#/components/schemas/CarpoolRide" },
      {
        type: "object",
        required: ["outing"],
        properties: {
          outing: {
            type: "object",
            required: ["id", "title", "status", "startAt", "endAt"],
            properties: {
              id: { type: "string" }, title: { type: "string" }, status: { type: "string" },
              startAt: { type: "string", format: "date-time" },
              endAt: { type: "string", format: "date-time" },
              venueName: { type: "string" },
              generalArea: { type: "string", nullable: true },
            },
          },
        },
      },
    ],
  },
  CarpoolRide: {
    type: "object",
    required: [
      "id",
      "departureAt",
      "departureArea",
      "seatCapacity",
      "acceptedPassengers",
      "availableSeats",
      "rideStatus",
      "driver",
      "isDriver",
      "myRequestStatus",
    ],
    properties: {
      id: { type: "string" },
      departureAt: { type: "string", format: "date-time" },
      departureArea: { type: "string" },
      seatCapacity: { type: "integer", minimum: 1 },
      acceptedPassengers: { type: "integer", minimum: 0 },
      availableSeats: { type: "integer", minimum: 0 },
      rideStatus: { type: "string", enum: ["open", "closed", "cancelled"] },
      driver: {
        type: "object",
        required: ["id", "name"],
        properties: { id: { type: "string" }, name: { type: "string" } },
      },
      isDriver: { type: "boolean" },
      myRequestStatus: {
        type: "string",
        nullable: true,
        enum: ["pending", "accepted", "rejected", "cancelled"],
      },
      passengerContactConsent: { type: "boolean" },
      driverContactConsent: { type: "boolean" },
      driverContact: { type: "string", nullable: true },
    },
  },
  CarpoolRequest: {
    type: "object",
    required: [
      "studentId",
      "fullName",
      "requestedAt",
      "requestStatus",
      "passengerContactConsent",
      "driverContactConsent",
    ],
    properties: {
      studentId: { type: "string" },
      fullName: { type: "string" },
      requestedAt: { type: "string", format: "date-time" },
      requestStatus: {
        type: "string",
        enum: ["pending", "accepted", "rejected", "cancelled"],
      },
      passengerContactConsent: { type: "boolean" },
      driverContactConsent: { type: "boolean" },
      passengerContact: { type: "string", nullable: true },
    },
  },
} as const;

const standardErrors = {
  "400": errorResponse("Invalid request"),
  "401": errorResponse("Authentication required"),
  "403": errorResponse("Student is not allowed to access this carpool resource"),
  "404": errorResponse("Outing, ride or request not found"),
  "409": errorResponse("Carpool state, time, role or capacity conflict"),
};

export const carpoolOpenApiPaths = {
  "/api/outings/carpool/notifications": {
    get: {
      ...secured,
      summary: "List carpool notification feed events for the signed-in student",
      description: "Up to 50 recent events per category, newest first: new rides offered in outings where the student is host or an accepted participant (excluding their own rides), pending seat requests on rides they drive, and passengers who left their rides. Cancelled rides, removed outings and deleted actors are excluded.",
      responses: {
        "200": {
          description: "Carpool notifications",
          ...jsonContent({
            type: "object",
            required: ["notifications"],
            properties: {
              notifications: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    id: { type: "string" },
                    kind: { type: "string", enum: ["carpool_ride_offered", "carpool_request", "carpool_left"] },
                    title: { type: "string" },
                    detail: { type: "string" },
                    href: { type: "string" },
                    date: { type: "string", format: "date-time" },
                  },
                },
              },
            },
          }),
        },
        "400": standardErrors["400"],
        "401": standardErrors["401"],
        "403": standardErrors["403"],
      },
    },
  },
  "/api/carpools/mine": {
    get: {
      ...secured,
      summary: "List the signed-in student's carpools across outings",
      description: "All (default) combines offered rides and requests that are pending or accepted. Offered includes all ride statuses; joined excludes rejected/cancelled requests. Includes past rides. Requires current outing membership; removed outings are excluded. Ordered by departureAt ascending, then ride ID ascending. outingOptions covers the entire selected tab before the outing filter and pagination. Contact consent rules match the outing rides list.",
      parameters: [
        { in: "query", name: "tab", schema: { type: "string", enum: ["all", "offered", "joined"], default: "all" } },
        { in: "query", name: "outingId", schema: { type: "integer", minimum: 1 } },
        { in: "query", name: "page", schema: { type: "integer", minimum: 1, default: 1 } },
      ],
      responses: {
        "200": {
          description: "Personal rides, outing filter options and pagination (20 rides per page). Unrelated outing filters return an empty list.",
          ...jsonContent({
            type: "object",
            required: ["rides", "outingOptions", "pagination"],
            properties: {
              rides: { type: "array", items: { $ref: "#/components/schemas/MyCarpoolRide" } },
              outingOptions: {
                type: "array",
                items: {
                  type: "object",
                  required: ["id", "title", "startAt"],
                  properties: {
                    id: { type: "string" },
                    title: { type: "string" },
                    startAt: { type: "string", format: "date-time" },
                  },
                },
              },
              pagination: {
                type: "object",
                required: ["page", "pageSize", "totalItems", "totalPages"],
                properties: {
                  page: { type: "integer", minimum: 1 },
                  pageSize: { type: "integer", enum: [20] },
                  totalItems: { type: "integer", minimum: 0 },
                  totalPages: { type: "integer", minimum: 0 },
                },
              },
            },
          }),
        },
        "400": errorResponse("Invalid tab, outingId or page"),
        "401": standardErrors["401"],
        "403": standardErrors["403"],
      },
    },
  },
  "/api/outings/{outingId}/carpool/rides": {
    get: {
      ...secured,
      summary: "List rides inside an outing",
      parameters: [
        outingId,
        {
          in: "query",
          name: "status",
          schema: { type: "string", enum: ["all", "open", "closed", "cancelled"] },
        },
        { in: "query", name: "page", schema: { type: "integer", minimum: 1 } },
      ],
      responses: {
        "200": {
          description: "Paginated ride list",
          ...jsonContent({
            type: "object",
            properties: {
              rides: {
                type: "array",
                items: { $ref: "#/components/schemas/CarpoolRide" },
              },
              pagination: { type: "object" },
            },
          }),
        },
        ...standardErrors,
      },
    },
    post: {
      ...secured,
      summary: "Offer one ride for an outing",
      parameters: [outingId],
      requestBody: {
        required: true,
        ...jsonContent({
          type: "object",
          required: ["departureAt", "departureArea", "seatCapacity"],
          properties: {
            departureAt: { type: "string", format: "date-time" },
            departureArea: { type: "string", maxLength: 150 },
            seatCapacity: { type: "integer", minimum: 1 },
          },
        }),
      },
      responses: { "201": { description: "Ride created" }, ...standardErrors },
    },
  },
  "/api/outings/{outingId}/carpool/rides/{rideId}": {
    patch: {
      ...secured,
      summary: "Update an open ride as its driver",
      parameters: [outingId, rideId],
      requestBody: {
        required: true,
        ...jsonContent({
          type: "object",
          properties: {
            departureAt: { type: "string", format: "date-time" },
            departureArea: { type: "string", maxLength: 150 },
            seatCapacity: { type: "integer", minimum: 1 },
          },
        }),
      },
      responses: { "200": { description: "Ride updated" }, ...standardErrors },
    },
  },
  "/api/outings/{outingId}/carpool/rides/{rideId}/close": {
    patch: {
      ...secured,
      summary: "Close a ride and reject its pending requests",
      parameters: [outingId, rideId],
      responses: { "200": { description: "Ride closed" }, ...standardErrors },
    },
  },
  "/api/outings/{outingId}/carpool/rides/{rideId}/cancel": {
    patch: {
      ...secured,
      summary: "Cancel a ride and its active requests",
      parameters: [outingId, rideId],
      responses: { "200": { description: "Ride cancelled" }, ...standardErrors },
    },
  },
  "/api/outings/{outingId}/carpool/rides/{rideId}/requests": {
    post: {
      ...secured,
      summary: "Request a seat",
      parameters: [outingId, rideId],
      responses: { "201": { description: "Seat requested" }, ...standardErrors },
    },
    get: {
      ...secured,
      summary: "List requests as the ride driver",
      parameters: [
        outingId,
        rideId,
        {
          in: "query",
          name: "status",
          schema: {
            type: "string",
            enum: ["all", "pending", "accepted", "rejected", "cancelled"],
          },
        },
        { in: "query", name: "page", schema: { type: "integer", minimum: 1 } },
      ],
      responses: { "200": { description: "Paginated request list" }, ...standardErrors },
    },
  },
  "/api/outings/{outingId}/carpool/rides/{rideId}/requests/me": {
    delete: {
      ...secured,
      summary: "Cancel the signed-in student's pending or accepted request",
      parameters: [outingId, rideId],
      responses: { "204": { description: "Request cancelled or already inactive" }, ...standardErrors },
    },
  },
  "/api/outings/{outingId}/carpool/rides/{rideId}/requests/{studentId}/accept": {
    patch: {
      ...secured,
      summary: "Accept a pending request with capacity enforcement",
      parameters: [outingId, rideId, studentId],
      responses: { "200": { description: "Request accepted" }, ...standardErrors },
    },
  },
  "/api/outings/{outingId}/carpool/rides/{rideId}/requests/{studentId}/reject": {
    patch: {
      ...secured,
      summary: "Reject a pending request",
      parameters: [outingId, rideId, studentId],
      responses: { "200": { description: "Request rejected" }, ...standardErrors },
    },
  },
  "/api/outings/{outingId}/carpool/rides/{rideId}/requests/me/contact-consent": {
    patch: {
      ...secured,
      summary: "Set passenger contact consent",
      parameters: [outingId, rideId],
      requestBody: {
        required: true,
        ...jsonContent({
          type: "object",
          required: ["consent"],
          properties: { consent: { type: "boolean" } },
        }),
      },
      responses: { "200": { description: "Passenger consent updated" }, ...standardErrors },
    },
  },
  "/api/outings/{outingId}/carpool/rides/{rideId}/requests/{studentId}/contact-consent": {
    patch: {
      ...secured,
      summary: "Set driver consent for one accepted passenger",
      parameters: [outingId, rideId, studentId],
      requestBody: {
        required: true,
        ...jsonContent({
          type: "object",
          required: ["consent"],
          properties: { consent: { type: "boolean" } },
        }),
      },
      responses: { "200": { description: "Driver consent updated" }, ...standardErrors },
    },
  },
} as const;
