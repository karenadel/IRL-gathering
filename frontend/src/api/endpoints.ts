
const ENDPOINTS = {
  AUTH: {
    LOGIN: "/auth/login",
    LOGOUT: "/auth/logout",
    ME: "/auth/me",

    REGISTER_STUDENT: "/auth/register/student",
    REGISTER_ORGANIZER: "/auth/register/organizer",
    REGISTER_MODERATOR: "/auth/register/moderator-request",

    SEND_EMAIL_VERIFICATION: "/auth/email-verifications",
    CONFIRM_EMAIL_VERIFICATION: "/auth/email-verifications/confirm",

    CHANGE_PASSWORD: "/auth/change-password",
    REQUEST_PASSWORD_RESET: "/auth/password-resets",
    VERIFY_PASSWORD_RESET: "/auth/password-resets/verify",
    CONFIRM_PASSWORD_RESET: "/auth/password-resets/confirm",
  },

  PROFILE: {
    ME: "/profile/me",
    INTERESTS: "/profile/me/interests",
    STUDENT: "/profile/students",
  },

  ORGANIZATION: {
    ME: "/organizations/me",
    LOGO: "/organizations/me/logo",
  },

  ORGANIZER_ANNOUNCEMENTS: {
    LIST: "/organizer/announcements",
  },

  INTERESTS: {
    LIST: "/interests",
    CUSTOM: "/interests/custom",
  },

  VENUES: {
    DETAIL: (id: string) => `/venues/${id}`,
    LIST: "/venues",
    CREATE: "/venues",
  },

  CARPOOLS: {
    MINE: "/carpools/mine",
  },

  OUTINGS: {
    PUBLIC: "/outings/public",
    LIST: "/outings",
    CREATE: "/outings",
    MINE: "/outings/mine",
    RECOMMENDED: "/outings/recommended",
    PARTICIPATING: "/outings/participating",
    SAVED: "/outings/saved",
    HISTORY: "/outings/history",
    IMAGE: "/outings/image",
  },

  REPORTS: {
    SUBMIT: "/reports",
  },

  MODERATION: {
    USERS: "/moderation/users",
    ACCOUNT_SANCTIONS: "/moderation/account-sanctions",
  },

  ADMIN: {
    MODERATOR_REQUESTS: "/admin/moderator-requests",
    VENUES: "/admin/venues",
    ACCOUNTS: "/admin/accounts",
  },

  STUDENT_VERIFICATION: {
    SUBMIT: "/student/verification-requests",
    LATEST: "/student/verification-requests/latest",
  },
} as const;

export default ENDPOINTS;
