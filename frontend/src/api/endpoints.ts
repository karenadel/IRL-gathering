
const ENDPOINTS = {
  AUTH: {
    LOGIN: "/auth/login",
    LOGOUT: "/auth/logout",
    ME: "/auth/me",

    REGISTER_STUDENT: "/auth/register/student",
    REGISTER_ORGANIZER: "/auth/register/organizer",

    SEND_EMAIL_VERIFICATION: "/auth/email-verifications",
    CONFIRM_EMAIL_VERIFICATION: "/auth/email-verifications/confirm",

    CHANGE_PASSWORD: "/auth/change-password",
    REQUEST_PASSWORD_RESET: "/auth/password-resets",
    CONFIRM_PASSWORD_RESET: "/auth/password-resets/confirm",
  },

  PROFILE: {
    ME: "/profile/me",
    INTERESTS: "/profile/me/interests", // TODO(backend): confirm path
  },

  ORGANIZATION: {
    ME: "/organizations/me", // TODO(backend): confirm path
  },

  INTERESTS: {
    LIST: "/interests",
  },

  STUDENT_VERIFICATION: {
    SUBMIT: "/student/verification-requests",
    LATEST: "/student/verification-requests/latest",
  },
} as const;

export default ENDPOINTS;
