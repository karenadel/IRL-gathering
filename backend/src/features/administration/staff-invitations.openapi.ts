const invitationIdParam = {
  name: "invitationId", in: "path", required: true, schema: { type: "integer", minimum: 1 },
};
const person = {
  type: "object",
  properties: { id: { type: "string" }, fullName: { type: "string" } },
};
const invitation = {
  type: "object",
  properties: {
    id: { type: "string" },
    proposedRole: { type: "string", enum: ["moderator", "administrator"] },
    previousRole: { type: "string", enum: ["student", "organizer", "moderator", "administrator"] },
    status: { type: "string", enum: ["pending", "accepted", "declined", "revoked"] },
    createdAt: { type: "string", format: "date-time" },
    decidedAt: { type: "string", format: "date-time", nullable: true },
    invitedUser: {
      type: "object",
      properties: {
        id: { type: "string" }, fullName: { type: "string" },
        email: { type: "string", format: "email" }, role: { type: "string" },
      },
    },
    invitedBy: person,
  },
};

export const staffInvitationOpenApiPaths = {
  "/api/admin/staff": {
    get: {
      tags: ["Admin staff invitations"], summary: "List new-account signup invitations",
      security: [{ cookieAuth: [] }],
      responses: { "200": { description: "Most recent 100 invitations (id, email, proposedRole, status, createdAt, claimedAt)" },
        "401": { description: "Authentication required" }, "403": { description: "Verified administrator required" } },
    },
    post: {
      tags: ["Admin staff invitations"],
      summary: "Email a signup invitation to a new staff member",
      description: "Creates a pending email invitation, not a staff account. The recipient chooses a password, verifies their email with OTP, then accepts a regular staff invitation. Never grants absolute status. Email delivery must be configured.",
      security: [{ cookieAuth: [] }],
      requestBody: { required: true, content: { "application/json": { schema: {
        type: "object", additionalProperties: false, required: ["email", "proposedRole"],
        properties: { email: { type: "string", format: "email" },
          proposedRole: { type: "string", enum: ["moderator", "administrator"] } },
      } } } },
      responses: {
        "201": { description: "Signup invitation emailed (id, email, proposedRole, status); token is never returned" },
        "400": { description: "Invalid input" }, "401": { description: "Authentication required" },
        "403": { description: "Verified administrator required" },
        "409": { description: "Account or pending invitation already exists" },
        "503": { description: "Mail or signup URL unavailable" },
      },
    },
  },
  "/api/admin/staff/{invitationId}": {
    delete: {
      tags: ["Admin staff invitations"], summary: "Revoke a pending new-account signup link",
      security: [{ cookieAuth: [] }],
      parameters: [{ name: "invitationId", in: "path", required: true, schema: { type: "integer", minimum: 1 } }],
      responses: { "200": { description: "Invitation revoked" }, "400": { description: "Invalid ID" },
        "401": { description: "Authentication required" }, "403": { description: "Verified administrator required" },
        "409": { description: "Not pending or unavailable" } },
    },
  },
  "/api/staff-signup/{token}": {
    get: {
      tags: ["Staff invitations"], summary: "Read signup invitation from email link",
      parameters: [{ name: "token", in: "path", required: true, schema: { type: "string" } }],
      responses: { "200": { description: "Pending recipient email and proposedRole" },
        "404": { description: "Link not found or already claimed" }, "429": { description: "Rate limited" } },
    },
    post: {
      tags: ["Staff invitations"], summary: "Create an account from an emailed staff signup link",
      description: "Creates an unverified ordinary organizer account and a pending staff invitation atomically. No staff access until OTP verification and separate acceptance. Recipient sets their own password; the URL token is single-use.",
      parameters: [{ name: "token", in: "path", required: true, schema: { type: "string" } }],
      requestBody: { required: true, content: { "application/json": { schema: {
        type: "object", additionalProperties: false, required: ["fullName", "contact", "gender", "password"],
        properties: { fullName: { type: "string" }, contact: { type: "string" },
          gender: { type: "string", enum: ["female", "male"] }, password: { type: "string", format: "password" } },
      } } } },
      responses: { "201": { description: "Account created; emailVerification sent/failed and next /verify-email; session cookie set" },
        "400": { description: "Invalid signup details" }, "404": { description: "Invalid link" },
        "409": { description: "Link already claimed or email already registered" }, "429": { description: "Rate limited" } },
    },
  },
  "/api/admin/staff/{userId}": {
    patch: {
      tags: ["Administration"],
      summary: "Edit staff name, contact or gender",
      description: "Email, role and absolute status cannot be changed. Only the absolute administrator may edit another regular administrator; pending applicants and deleted staff cannot be edited.",
      security: [{ cookieAuth: [] }],
      parameters: [{ name: "userId", in: "path", required: true, schema: { type: "integer", minimum: 1 } }],
      requestBody: { required: true, content: { "application/json": { schema: {
        type: "object", additionalProperties: false, minProperties: 1,
        properties: { fullName: { type: "string", minLength: 2, maxLength: 150 },
          contact: { type: "string" }, gender: { type: "string", enum: ["female", "male"] } },
      } } } },
      responses: {
        "200": { description: "Updated staff profile (id, fullName, email, contact, gender, role)" },
        "400": { description: "Invalid fields or ID" },
        "401": { description: "Authentication required" },
        "403": { description: "Insufficient permission or ineligible target" },
        "404": { description: "Staff member not found" },
      },
    },
  },
  "/api/admin/staff-invitations": {
    get: {
      tags: ["Admin staff invitations"],
      summary: "List staff invitations",
      description: "Defaults to pending invitations. Accepted, declined and revoked rows remain auditable.",
      security: [{ cookieAuth: [] }],
      parameters: [{
        name: "status", in: "query", required: false,
        schema: { type: "string", enum: ["pending", "accepted", "declined", "revoked", "all"], default: "pending" },
      }],
      responses: {
        "200": { description: "Invitations", content: { "application/json": { schema: { type: "object", properties: {
          invitations: { type: "array", items: invitation },
        } } } } },
        "400": { description: "Invalid status filter" },
        "401": { description: "Authentication required" },
        "403": { description: "Administrator with verified email required" },
      },
    },
    post: {
      tags: ["Admin staff invitations"],
      summary: "Invite an existing user to a staff role",
      description: "Issuing an invitation does not change the target role. Only a student, organizer or moderator may be invited to moderator or regular administrator; absolute-admin status is never granted. Accepted users keep historical activity under their previous role.",
      security: [{ cookieAuth: [] }],
      requestBody: {
        required: true,
        content: { "application/json": { schema: {
          type: "object", additionalProperties: false, required: ["userId", "proposedRole"],
          properties: {
            userId: { type: "integer", minimum: 1 },
            proposedRole: { type: "string", enum: ["moderator", "administrator"] },
          },
        } } },
      },
      responses: {
        "201": { description: "Invitation created", content: { "application/json": { schema: invitation } } },
        "400": { description: "Invalid target or role" },
        "401": { description: "Authentication required" },
        "403": { description: "Administrator with verified email required" },
        "404": { description: "Account not found" },
        "409": { description: "Account not invitable or already has a pending invitation" },
      },
    },
  },
  "/api/admin/staff-invitations/{invitationId}": {
    delete: {
      tags: ["Admin staff invitations"],
      summary: "Revoke a pending invitation",
      security: [{ cookieAuth: [] }],
      parameters: [invitationIdParam],
      responses: {
        "200": { description: "Invitation revoked" },
        "400": { description: "Invalid invitation ID" },
        "401": { description: "Authentication required" },
        "403": { description: "Administrator with verified email required" },
        "404": { description: "Invitation not found" },
        "409": { description: "Invitation is not pending" },
      },
    },
  },
  "/api/staff-invitations/mine": {
    get: {
      tags: ["Staff invitations"],
      summary: "List my pending staff invitations",
      security: [{ cookieAuth: [] }],
      responses: {
        "200": { description: "Pending invitations addressed to the signed-in user" },
        "401": { description: "Authentication required" },
        "403": { description: "Verified email required" },
      },
    },
  },
  "/api/staff-invitations/{invitationId}/accept": {
    post: {
      tags: ["Staff invitations"],
      summary: "Accept my staff invitation",
      description: "Switches the active role only if the invitation is still pending and the original role is unchanged. Keeps old role records and activity; only the new role grants access. Acceptance revokes existing sessions; sign in again.",
      security: [{ cookieAuth: [] }],
      parameters: [invitationIdParam],
      responses: {
        "200": { description: "Role switched and sessions revoked" },
        "400": { description: "Invalid invitation ID" },
        "401": { description: "Authentication required" },
        "403": { description: "Verified email required" },
        "404": { description: "Invitation not found or addressed to another user" },
        "409": { description: "No longer pending, role changed or account ineligible" },
      },
    },
  },
  "/api/staff-invitations/{invitationId}/decline": {
    post: {
      tags: ["Staff invitations"],
      summary: "Decline my staff invitation",
      security: [{ cookieAuth: [] }],
      parameters: [invitationIdParam],
      responses: {
        "200": { description: "Invitation declined" },
        "400": { description: "Invalid invitation ID" },
        "401": { description: "Authentication required" },
        "403": { description: "Verified email required" },
        "404": { description: "Invitation not found or addressed to another user" },
        "409": { description: "Invitation is not pending" },
      },
    },
  },
};
