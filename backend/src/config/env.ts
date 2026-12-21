import "dotenv/config";
import { randomBytes } from "node:crypto";

function required(name: string): string {
  const value = process.env[name];

  if (!value) {
    throw new Error(`${name} is required`);
  }

  return value;
}

function portFrom(value: string | undefined): number {
  const port = Number(value ?? 3000);

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer between 1 and 65535");
  }

  return port;
}

function intFrom(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined) return fallback;

  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1) {
    throw new Error(`${name} must be a positive integer`);
  }

  return value;
}

const nodeEnv = process.env.NODE_ENV ?? "development";
const isProduction = nodeEnv === "production";
const allowedOrigins = (
  process.env.AUTH_ALLOWED_ORIGINS ??
  (isProduction ? "" : "http://localhost:5173,http://127.0.0.1:5173")
)
  .split(",")
  .map((value) => value.trim())
  .filter(Boolean);

if (isProduction && allowedOrigins.length === 0) {
  throw new Error("AUTH_ALLOWED_ORIGINS is required in production");
}

const otpSecret =
  process.env.AUTH_OTP_SECRET ?? randomBytes(32).toString("hex");

if (!process.env.AUTH_OTP_SECRET && isProduction) {
  throw new Error("AUTH_OTP_SECRET is required in production");
}

const mailTransport = (
  process.env.AUTH_MAIL_TRANSPORT ?? "memory"
).toLowerCase();
if (!["memory", "mailjet", "brevo"].includes(mailTransport)) {
  throw new Error('AUTH_MAIL_TRANSPORT must be "memory", "mailjet", or "brevo"');
}

if (isProduction && mailTransport === "memory") {
  throw new Error('AUTH_MAIL_TRANSPORT must be "mailjet" or "brevo" in production');
}

if (mailTransport === "brevo" && (!process.env.AUTH_BREVO_API_KEY?.trim() || !process.env.AUTH_MAIL_FROM?.trim())) {
  throw new Error("AUTH_BREVO_API_KEY and AUTH_MAIL_FROM are required for Brevo");
}

if (
  mailTransport === "mailjet" &&
  (!process.env.AUTH_MAILJET_API_KEY ||
    !process.env.AUTH_MAILJET_SECRET_KEY ||
    !process.env.AUTH_MAIL_FROM)
) {
  throw new Error(
    "AUTH_MAILJET_API_KEY, AUTH_MAILJET_SECRET_KEY and AUTH_MAIL_FROM are required for Mailjet",
  );
}

export const env = {
  databaseUrl: required("DATABASE_URL"),
  port: portFrom(process.env.PORT),
  nodeEnv,
  isProduction,
  session: {
    cookieName: process.env.AUTH_COOKIE_NAME ?? "irlg_session",
    ttlDays: 30,
    secure: isProduction,
  },
  otp: {
    secret: otpSecret,
    ttlMinutes: intFrom("AUTH_OTP_TTL_MINUTES", 10),
    resendSeconds: intFrom("AUTH_OTP_RESEND_SECONDS", 60),
    maxAttempts: intFrom("AUTH_OTP_MAX_ATTEMPTS", 5),
    maxSendsPerHour: intFrom("AUTH_OTP_MAX_SENDS_PER_HOUR", 5),
  },
  mail: {
    transport: mailTransport,
    from: process.env.AUTH_MAIL_FROM ?? "no-reply@irlg.local",
    mailjetApiKey: process.env.AUTH_MAILJET_API_KEY ?? "",
    mailjetSecretKey: process.env.AUTH_MAILJET_SECRET_KEY ?? "",
    brevoApiKey: (process.env.AUTH_BREVO_API_KEY ?? "").trim(),
  },
  cloudinary: {
    cloudName: (process.env.CLOUDINARY_CLOUD_NAME ?? "").trim(),
    apiKey: (process.env.CLOUDINARY_API_KEY ?? "").trim(),
    apiSecret: (process.env.CLOUDINARY_API_SECRET ?? "").trim(),
  },
  allowedOrigins,
  password: {
    minLength: 12,
    maxBytes: 72,
    bcryptRounds: 12,
  },
  // Optional until the delete endpoint is enabled; absence must fail closed.
  accountDeletionPasswordHash: process.env.ACCOUNT_DELETION_PASSWORD_HASH,
} as const;
