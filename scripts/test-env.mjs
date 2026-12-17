import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export function loadTestEnv(envFile) {
  const target = path.resolve(root, envFile ?? "backend/.env");
  if (envFile && !fs.existsSync(target)) throw new Error(`Environment file does not exist: ${target}`);
  if (fs.existsSync(target)) process.loadEnvFile(target);
  process.env.NODE_ENV = "test";
  process.env.AUTH_MAIL_TRANSPORT = "memory";
  // Upload suites replace Cloudinary's SDK methods; never inherit live keys.
  process.env.CLOUDINARY_CLOUD_NAME = "automated-test";
  process.env.CLOUDINARY_API_KEY = "automated-test";
  process.env.CLOUDINARY_API_SECRET = "automated-test";
  process.env.AUTH_MAILJET_API_KEY = "automated-test";
  process.env.AUTH_MAILJET_SECRET_KEY = "automated-test";
}
export function databaseIdentity(raw) {
  const url = new URL(raw);
  return `${url.hostname.toLowerCase().replace(/-pooler(?=\.)/, "")}:${url.port || "5432"}${url.pathname}:${url.searchParams.get("schema") ?? "public"}`;
}
export function requireDisposableDatabase() {
  if (!process.env.TEST_DATABASE_URL || !process.env.DATABASE_URL || process.env.TEST_DATABASE_ISOLATED !== "yes" || databaseIdentity(process.env.TEST_DATABASE_URL) === databaseIdentity(process.env.DATABASE_URL)) {
    throw new Error("Tests need a distinct TEST_DATABASE_URL and TEST_DATABASE_ISOLATED=yes. Pooled and direct URLs for the same database do not count as isolation.");
  }
  if (process.env.IRL_TEST_DISPOSABLE !== "yes") throw new Error("Use a disposable test database, then set IRL_TEST_DISPOSABLE=yes. Never use the team's demo database: lifecycle tests can modify account data.");
}
