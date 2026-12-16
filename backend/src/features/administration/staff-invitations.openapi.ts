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
      description: "Issuing an invitation does not change the target role. Only a student, organizer or moderator may be invited to moderator or regular administrator; absolute-admin status is never granted. Acceptance requires that the account has no role history that the exactly-one-subtype constraint would strand.",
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
      description: "Switches the active role only if the invitation is still pending, the original role is unchanged and no historical activity prevents removing the old subtype. Acceptance revokes existing sessions; sign in again.",
      security: [{ cookieAuth: [] }],
      parameters: [invitationIdParam],
      responses: {
        "200": { description: "Role switched and sessions revoked" },
        "400": { description: "Invalid invitation ID" },
        "401": { description: "Authentication required" },
        "403": { description: "Verified email required" },
        "404": { description: "Invitation not found or addressed to another user" },
        "409": { description: "No longer pending, role changed, account ineligible or role history conflict" },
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
