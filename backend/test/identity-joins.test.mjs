// Read-only regression/benchmark; does not create sessions or change accounts.
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { performance } from "node:perf_hooks";
import { isDeepStrictEqual } from "node:util";
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../dist/generated/prisma/client.js";
import { identityInclude } from "../dist/src/features/auth/identity.js";
const identity = raw => { const u = new URL(raw); return `${u.hostname.replace(/-pooler(?=\.)/, "")}:${u.port || "5432"}${u.pathname}:${u.searchParams.get("schema") ?? "public"}`; };
if (!process.env.TEST_DATABASE_URL || !process.env.DATABASE_URL || process.env.TEST_DATABASE_ISOLATED !== "yes" || identity(process.env.DATABASE_URL) === identity(process.env.TEST_DATABASE_URL)) throw new Error("Use a distinct isolated TEST_DATABASE_URL");
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.TEST_DATABASE_URL }), log: [{ emit: "event", level: "query" }] });
let count = 0;
prisma.$on("query", () => count++);
after(() => prisma.$disconnect());
const normalize = row => row && { ...row, receivedStaffInvitations: [...row.receivedStaffInvitations].sort((a, b) => a.invitationId - b.invitationId) };
for (const role of ["student", "organizer", "moderator", "administrator"]) {
  test(`${role}: joined identity matches existing relation reads in one SQL query`, async () => {
    const account = await prisma.user.findFirst({ where: { role, deletedAt: null }, select: { userId: true } });
    assert.ok(account, `The isolated database needs a ${role} fixture`);
    const old = await prisma.user.findUnique({ relationLoadStrategy: "query", where: { userId: account.userId }, include: identityInclude });
    count = 0; const started = performance.now();
    const joined = await prisma.user.findUnique({ relationLoadStrategy: "join", where: { userId: account.userId }, include: identityInclude });
    const queryCount = count;
    // Avoid printing identity values or password hashes if equality ever fails.
    assert.equal(isDeepStrictEqual(normalize(old), normalize(joined)), true, "Identity payload changed");
    assert.equal(queryCount, 1);
    console.log(`${role}: ${queryCount} SQL query, ${Math.round(performance.now() - started)} ms; parity passed`);
  });
}
