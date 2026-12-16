const jsonContent = (schema: object) => ({
  content: { "application/json": { schema } },
});

const errorResponse = (description: string) => ({
  description,
  ...jsonContent({ $ref: "#/components/schemas/ErrorResponse" }),
});

const registrationSuccess = {
  description: "Account created; verification email delivery was attempted",
  headers: {
    "Set-Cookie": {
      description: "HttpOnly session cookie",
      schema: { type: "string" },
    },
  },
  ...jsonContent({ $ref: "#/components/schemas/RegistrationResponse" }),
};

const registrationResponses = {
  "201": registrationSuccess,
  "400": errorResponse("Invalid registration input"),
  "409": errorResponse("Email is already registered"),
  "500": errorResponse("Unexpected server error"),
};

export const authOpenApiSchemas = {
  ErrorResponse: {
    type: "object",
    required: ["error"],
    properties: {
      error: {
        type: "object",
        required: ["code", "message"],
        properties: {
          code: { type: "string", example: "VALIDATION_ERROR" },
          message: { type: "string", example: "Enter a valid email address" },
        },
      },
    },
  },
  PublicIdentity: {
    type: "object",
    required: [
      "id",
      "fullName",
      "profilePhotoUrl",
      "email",
      "role",
      "accountState",
      "emailVerified",
      "academicYear",
      "onboardingComplete",
      "moderatorApprovalStatus",
      "isAbsolute",
    ],
    properties: {
      id: { type: "string", example: "45" },
      fullName: { type: "string", example: "Test Student" },
      profilePhotoUrl: { type: "string", format: "uri", nullable: true, readOnly: true },
      email: { type: "string", format: "email", example: "student@eng-st.cu.edu.eg" },
      role: {
        type: "string",
        enum: ["student", "organizer", "moderator", "administrator"],
      },
      accountState: { type: "string", example: "active" },
      emailVerified: { type: "boolean", example: false },
      academicYear: { type: "integer", nullable: true, minimum: 0, maximum: 5 },
      onboardingComplete: { type: "boolean", example: false },
      moderatorApprovalStatus: { type: "string", nullable: true, example: null },
      isAbsolute: {
        type: "boolean",
        description: "True only for the designated absolute administrator.",
        example: false,
      },
    },
  },
  EmailVerificationResult: {
    type: "object",
    required: ["status", "retryAfterSeconds"],
    properties: {
      status: { type: "string", enum: ["sent", "failed"] },
      retryAfterSeconds: { type: "integer", minimum: 0, example: 60 },
    },
  },
  RegistrationResponse: {
    type: "object",
    required: ["user", "emailVerification"],
    properties: {
      user: { $ref: "#/components/schemas/PublicIdentity" },
      emailVerification: { $ref: "#/components/schemas/EmailVerificationResult" },
    },
  },
  IdentityResponse: {
    type: "object",
    required: ["user"],
    properties: {
      user: { $ref: "#/components/schemas/PublicIdentity" },
    },
  },
  RegistrationFields: {
    type: "object",
    required: ["fullName", "email", "password", "gender", "contact"],
    properties: {
      fullName: { type: "string", minLength: 2, maxLength: 150 },
      email: { type: "string", format: "email" },
      password: {
        type: "string",
        format: "password",
        minLength: 12,
        description: "Maximum 72 UTF-8 bytes",
      },
      gender: {
        type: "string",
        enum: ["female", "male"],
      },
      contact: { type: "string", example: "+201001234567" },
    },
  },
  StudentRegistrationRequest: {
    allOf: [
      { $ref: "#/components/schemas/RegistrationFields" },
      {
        type: "object",
        required: ["academicYear"],
        properties: {
          email: {
            type: "string",
            format: "email",
            description: "Must use the exact eng-st.cu.edu.eg domain",
          },
          academicYear: { type: "integer", minimum: 0, maximum: 5 },
        },
      },
    ],
  },
  OtpConfirmationRequest: {
    type: "object",
    required: ["code"],
    properties: {
      code: {
        type: "string",
        pattern: "^[0-9]{6}$",
        example: "123456",
      },
    },
  },
  LoginRequest: {
    type: "object",
    required: ["email", "password"],
    properties: {
      email: { type: "string", format: "email" },
      password: { type: "string", format: "password" },
    },
  },
  ChangePasswordRequest: {
    type: "object",
    required: ["currentPassword", "newPassword"],
    properties: {
      currentPassword: { type: "string", format: "password" },
      newPassword: {
        type: "string",
        format: "password",
        minLength: 12,
        description: "Maximum 72 UTF-8 bytes",
      },
    },
  },
  PasswordResetRequest: {
    type: "object",
    required: ["email"],
    properties: {
      email: { type: "string", format: "email" },
    },
  },
  PasswordResetVerificationRequest: {
    type: "object",
    required: ["email", "code"],
    properties: {
      email: { type: "string", format: "email" },
      code: {
        type: "string",
        pattern: "^[0-9]{6}$",
        example: "123456",
      },
    },
  },
  PasswordResetConfirmationRequest: {
    type: "object",
    required: ["resetToken", "newPassword"],
    properties: {
      resetToken: {
        type: "string",
        description: "Short-lived token returned after OTP verification",
      },
      newPassword: {
        type: "string",
        format: "password",
        minLength: 12,
        description: "Maximum 72 UTF-8 bytes",
      },
    },
  },
} as const;

export const authOpenApiPaths = {
  "/api/auth/register/student": {
    post: {
      tags: ["Auth"],
      summary: "Register a student account",
      requestBody: {
        required: true,
        ...jsonContent({ $ref: "#/components/schemas/StudentRegistrationRequest" }),
      },
      responses: registrationResponses,
    },
  },
  "/api/auth/register/organizer": {
    post: {
      tags: ["Auth"],
      summary: "Register an organizer account",
      requestBody: {
        required: true,
        ...jsonContent({ $ref: "#/components/schemas/RegistrationFields" }),
      },
      responses: registrationResponses,
    },
  },
  "/api/auth/register/moderator-request": {
    post: {
      tags: ["Auth"],
      summary: "Submit a moderator account request",
      description: "The moderator remains pending after email verification until an administrator approves the request.",
      requestBody: {
        required: true,
        ...jsonContent({ $ref: "#/components/schemas/RegistrationFields" }),
      },
      responses: registrationResponses,
    },
  },
  "/api/auth/email-verifications": {
    post: {
      tags: ["Auth"],
      summary: "Resend the signed-in user's verification OTP",
      security: [{ cookieAuth: [] }],
      responses: {
        "202": {
          description: "Verification email accepted for delivery",
          ...jsonContent({
            type: "object",
            required: ["emailVerification"],
            properties: {
              emailVerification: {
                $ref: "#/components/schemas/EmailVerificationResult",
              },
            },
          }),
        },
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Account is not active"),
        "409": errorResponse("Email is already verified"),
        "429": errorResponse("Resend cooldown or hourly limit reached"),
        "503": errorResponse("Email delivery failed"),
      },
    },
  },
  "/api/auth/email-verifications/confirm": {
    post: {
      tags: ["Auth"],
      summary: "Confirm the signed-in user's verification OTP",
      security: [{ cookieAuth: [] }],
      requestBody: {
        required: true,
        ...jsonContent({ $ref: "#/components/schemas/OtpConfirmationRequest" }),
      },
      responses: {
        "200": {
          description: "Email verified; returns the refreshed identity",
          ...jsonContent({ $ref: "#/components/schemas/IdentityResponse" }),
        },
        "400": errorResponse("OTP is invalid, expired, or malformed"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Account is not active"),
      },
    },
  },
  "/api/auth/login": {
    post: {
      tags: ["Auth"],
      summary: "Log in with email and password",
      requestBody: {
        required: true,
        ...jsonContent({ $ref: "#/components/schemas/LoginRequest" }),
      },
      responses: {
        "200": {
          description: "Login succeeded",
          headers: {
            "Set-Cookie": {
              description: "HttpOnly session cookie",
              schema: { type: "string" },
            },
          },
          ...jsonContent({ $ref: "#/components/schemas/IdentityResponse" }),
        },
        "400": errorResponse("Invalid email"),
        "401": errorResponse("Email or password is incorrect"),
        "403": errorResponse("Account is not active"),
        "429": errorResponse("Login rate limit reached"),
      },
    },
  },
  "/api/auth/me": {
    get: {
      tags: ["Auth"],
      summary: "Get the current signed-in user",
      security: [{ cookieAuth: [] }],
      responses: {
        "200": {
          description: "Current identity",
          ...jsonContent({ $ref: "#/components/schemas/IdentityResponse" }),
        },
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Account is not active"),
      },
    },
  },
  "/api/auth/logout": {
    post: {
      tags: ["Auth"],
      summary: "Log out the current session",
      description: "Revokes the current session when present and clears its cookie.",
      security: [{ cookieAuth: [] }],
      responses: {
        "204": {
          description: "Logged out; no response body",
          headers: {
            "Set-Cookie": {
              description: "Clears the session cookie",
              schema: { type: "string" },
            },
          },
        },
      },
    },
  },
  "/api/auth/change-password": {
    post: {
      tags: ["Auth"],
      summary: "Change the signed-in user's password",
      description: "Requires the current password and revokes all sessions after success.",
      security: [{ cookieAuth: [] }],
      requestBody: {
        required: true,
        ...jsonContent({ $ref: "#/components/schemas/ChangePasswordRequest" }),
      },
      responses: {
        "204": { description: "Password changed and all sessions revoked" },
        "400": errorResponse("Current or new password is invalid"),
        "401": errorResponse("Authentication required"),
        "403": errorResponse("Account is not active"),
        "409": errorResponse("Password changed in another session"),
      },
    },
  },
  "/api/auth/password-resets": {
    post: {
      tags: ["Auth"],
      summary: "Request a password-reset OTP",
      description: "Sends a reset code when the account is active, returns 404 when no account exists for that email, and keeps deleted accounts silent.",
      requestBody: {
        required: true,
        ...jsonContent({ $ref: "#/components/schemas/PasswordResetRequest" }),
      },
      responses: {
        "202": {
          description: "Request accepted",
          ...jsonContent({
            type: "object",
            required: ["message"],
            properties: {
              message: {
                type: "string",
                example: "If the address exists, a password reset code has been sent.",
              },
            },
          }),
        },
        "400": errorResponse("Email is malformed"),
        "404": errorResponse("No account is registered with that email"),
        "429": errorResponse("Password-reset request limit reached"),
      },
    },
  },
  "/api/auth/password-resets/verify": {
    post: {
      tags: ["Auth"],
      summary: "Verify a password-reset OTP",
      requestBody: {
        required: true,
        ...jsonContent({
          $ref: "#/components/schemas/PasswordResetVerificationRequest",
        }),
      },
      responses: {
        "200": {
          description: "OTP verified; continue to the new-password screen",
          ...jsonContent({
            type: "object",
            required: ["resetToken"],
            properties: {
              resetToken: {
                type: "string",
                description: "Short-lived secret required to set the new password",
              },
            },
          }),
        },
        "400": errorResponse("OTP is invalid or expired"),
        "429": errorResponse("Verification attempt limit reached"),
      },
    },
  },
  "/api/auth/password-resets/confirm": {
    post: {
      tags: ["Auth"],
      summary: "Set a new password after OTP verification",
      description: "Consumes the reset token and revokes every existing session.",
      requestBody: {
        required: true,
        ...jsonContent({
          $ref: "#/components/schemas/PasswordResetConfirmationRequest",
        }),
      },
      responses: {
        "204": { description: "Password changed; continue to login" },
        "400": errorResponse("Reset token or new password is invalid"),
        "429": errorResponse("Password-reset action limit reached"),
      },
    },
  },
} as const;
