import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { root, loadTestEnv, requireDisposableDatabase } from "./test-env.mjs";

const args = process.argv.slice(2);
if (args.length && !(args.length === 2 && args[0] === "--env")) throw new Error("Usage: node scripts/prepare-test-db.mjs [--env backend/.env.testing]");
loadTestEnv(args[1]); requireDisposableDatabase();
const password = process.env.IRL_TEST_PASSWORD;
if (!password || password.length < 12 || Buffer.byteLength(password) > 72) throw new Error("Set IRL_TEST_PASSWORD to a private test password of 12–72 bytes.");
const requireBackend = createRequire(path.join(root, "backend/package.json"));
const { Client } = requireBackend("pg");
const probe = new Client({ connectionString: process.env.TEST_DATABASE_URL });
await probe.connect();
try {
  const table = await probe.query(`SELECT to_regclass('"User"') AS name`);
  if (table.rows[0].name) {
    const users = await probe.query('SELECT count(*)::int AS count FROM "User"');
    if (users.rows[0].count) throw new Error("Preparation requires an empty test database. Existing users found; nothing was reset or seeded. Use a new database, or run tests against your already prepared test database.");
  }
} finally { await probe.end(); }

const childEnv = { ...process.env, DATABASE_URL: process.env.TEST_DATABASE_URL };
for (const command of [
  ["node_modules/prisma/build/index.js", "generate", "--config", "prisma7.config.ts"],
  ["node_modules/prisma/build/index.js", "migrate", "deploy", "--config", "prisma7.config.ts"],
  ["node_modules/typescript/bin/tsc"],
]) {
  const result = spawnSync(process.execPath, command, { cwd: path.join(root, "backend"), env: childEnv, stdio: "inherit", windowsHide: true });
  if (result.error || result.status !== 0) throw result.error ?? new Error("Test database preparation failed; inspect the command output.");
}
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
const { prisma } = await import("../backend/dist/src/config/prisma.js");
const bcrypt = requireBackend("bcryptjs");
const hash = await bcrypt.hash(password, 10);
const absoluteEmail = process.env.TEST_ABSOLUTE_ADMIN_EMAIL ?? "admin.verify.58a2e5257176@irlg.test";
try {
  await prisma.$transaction(async tx => {
    const create = (role, name, email, subtype) => tx.user.create({ data: {
      fullName: `Automated Test ${name}`, email, passwordHash: hash, gender: "female",
      contact: "+201000000099", role, emailVerifiedAt: new Date(), ...subtype,
    } });
    const absolute = await create("administrator", "Absolute Admin", absoluteEmail, { administrator: { create: { isAbsolute: true } } });
    await create("administrator", "Admin", "test.admin@irlg.test", { administrator: { create: { createdByAdminId: absolute.userId } } });
    await create("moderator", "Moderator", "test.moderator@irlg.test", { moderator: { create: { approvalStatus: "approved", decidedAt: new Date(), decidedByAdminId: absolute.userId } } });
    const student = await create("student", "Student", "test.student@eng-st.cu.edu.eg", { student: { create: { academicYear: 2, onboardingCompletedAt: new Date() } } });
    const organizer = await create("organizer", "Organizer", "test.organizer@irlg.test", { organizer: { create: {} } });
    await tx.organization.create({ data: { organizerId: organizer.userId, organizationName: "Automated Test Organization", organizationType: "Technology" } });
    const interest = await tx.interest.create({ data: { interestName: "Automated Test Interest", interestCategory: "Technology", isCustom: false, createdByAdminId: absolute.userId } });
    await tx.studentInterest.create({ data: { studentId: student.userId, interestId: interest.interestId } });
    await tx.venue.create({ data: { venueName: "Automated Test Venue", generalArea: "Dokki", address: "Test fixture address", createdByAdminId: absolute.userId, createdAt: new Date() } });
  });
  console.log("Prepared five isolated test roles, one venue and one interest. Password comes from IRL_TEST_PASSWORD; no emails sent.");
} finally { await prisma.$disconnect(); }
