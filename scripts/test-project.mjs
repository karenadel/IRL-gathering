import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { roles, suites } from "./test-manifest.mjs";
import { loadTestEnv, requireDisposableDatabase } from "./test-env.mjs";
import { execFileSync } from "node:child_process";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const flag = name => args.includes(name);
const value = name => { const i = args.indexOf(name); return i < 0 ? undefined : args[i + 1]; };
const role = value("--role") ?? "all";
const unitOnly = flag("--unit");
const planOnly = flag("--plan");
const known = new Set(["--role", "--suite", "--env", "--all", "--unit", "--plan", "--help", "--no-build"]);
for (let i = 0; i < args.length; i++) {
  if (!known.has(args[i])) throw new Error(`Unknown option: ${args[i]}`);
  if (["--role", "--suite", "--env"].includes(args[i])) { if (!args[i + 1] || args[i + 1].startsWith("--")) throw new Error(`${args[i]} needs a value`); i++; }
}
if (role !== "all" && !roles.includes(role)) throw new Error(`Role must be: all, ${roles.join(", ")}`);
if (flag("--help")) {
  console.log("node scripts/test-project.mjs --all | --role student|organizer|moderator|admin|absolute-admin\n  --unit: database-free tests only\n  --plan: list selected suites without building or running\n  --env backend/.env.testing: explicit environment file\n  --suite filename.test.mjs: run one named suite\n  --no-build: use existing generated client and dist (advanced)");
  process.exit(0);
}
const selected = suites.filter(s => (role === "all" || s.roles.includes(role)) && (!unitOnly || s.kind === "unit") && (!value("--suite") || s.file === value("--suite")));
if (!selected.length) throw new Error("No matching suite; use --plan to see the available names.");
for (const s of selected) if (!fs.existsSync(path.join(root, s.project, "test", s.file))) throw new Error(`Missing test file: ${s.file}`);
if (planOnly) {
  console.log(`Reference: main; role=${role}; mode=${unitOnly ? "unit" : "unit + integration"}`);
  selected.forEach(s => console.log(`${s.kind.padEnd(11)} ${s.project}/test/${s.file}`));
  process.exit(0);
}
const [major, minor] = process.versions.node.split(".").map(Number);
if (major !== 22 || minor < 22) throw new Error("Use Node 22.22 or later in the Node 22 release line, matching this project.");
loadTestEnv(value("--env"));
if (unitOnly) process.env.DATABASE_URL = "postgresql://unused:unused@127.0.0.1:1/irl_unit_no_database";
const integration = selected.some(s => s.kind === "integration");
if (integration) requireDisposableDatabase();
process.env.AUTH_MAIL_TRANSPORT = "memory";
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const reportDir = path.join(root, "test-results", stamp);
fs.mkdirSync(reportDir, { recursive: true });
let currentChild;
let interrupted = false;
process.once("SIGINT", () => { interrupted = true; currentChild?.kill("SIGTERM"); process.exitCode = 130; });
function run(label, commandArgs, cwd, { env = process.env, quiet = false } = {}) {
  if (interrupted) return Promise.resolve({ label, exitCode: 130 });
  return new Promise(resolve => {
    const started = Date.now();
    const log = fs.createWriteStream(path.join(reportDir, `${label.replace(/[^a-z0-9.-]/gi, "_")}.log`));
    let output = "";
    currentChild = spawn(process.execPath, commandArgs, { cwd, env, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    const child = currentChild;
    const timeout = setTimeout(() => { log.write("\nSuite exceeded 10 minutes; terminating.\n"); child.kill("SIGTERM"); }, 600_000);
    for (const stream of [currentChild.stdout, currentChild.stderr]) stream.on("data", chunk => { log.write(chunk); output += chunk; if (!quiet) process.stdout.write(chunk); });
    currentChild.once("error", error => { output += error.message; });
    currentChild.once("close", code => {
      clearTimeout(timeout);
      log.end();
      const count = key => Number(output.match(new RegExp(`^# ${key} (\\d+)$`, "m"))?.[1] ?? 0);
      resolve({ label, exitCode: code ?? 1, durationMs: Date.now() - started, tests: count("tests"), passed: count("pass"), failed: count("fail"), skipped: count("skipped") });
    });
  });
}
const results = [];
async function build(label, project, commandArgs, env) {
  console.log(`\n[BUILD] ${label}`);
  const result = await run(label, commandArgs, path.join(root, project), { env });
  results.push(result);
  if (result.exitCode) throw new Error(`${label} failed; inspect ${reportDir}`);
}
try {
  if (!flag("--no-build")) {
    await build("prisma-generate", "backend", ["node_modules/prisma/build/index.js", "generate", "--config", "prisma7.config.ts"]);
    await build("backend-build", "backend", ["node_modules/typescript/bin/tsc"]);
    await build("frontend-types", "frontend", ["node_modules/typescript/bin/tsc", "-b"]);
    await build("frontend-build", "frontend", ["node_modules/vite/bin/vite.js", "build"]);
  }
  if (integration) {
    // Status only: never silently deploy migrations or run a seed against a supplied database.
    await build("test-database-migration-status", "backend", ["node_modules/prisma/build/index.js", "migrate", "status", "--config", "prisma7.config.ts"], { ...process.env, DATABASE_URL: process.env.TEST_DATABASE_URL });
  }
  for (const s of selected) {
    console.log(`\n[TEST] ${s.project}/${s.file}`);
    const result = await run(`${s.project}-${s.file}`, ["--experimental-strip-types", "--test", "--test-concurrency=1", `test/${s.file}`], path.join(root, s.project));
    if (!result.exitCode && result.tests === 0) { result.exitCode = 1; result.message = "No tests were reported"; }
    results.push({ ...result, kind: s.kind, roles: s.roles });
    console.log(`[${result.exitCode ? "FAIL" : "PASS"}] ${s.file}`);
    if (interrupted) break;
  }
} catch (error) {
  console.error(error.message);
  if (!results.some(r => r.exitCode)) results.push({ label: "setup", exitCode: 1, message: error.message });
} finally {
  const failed = results.filter(r => r.exitCode !== 0);
  let commit = "unknown";
  try { commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8", windowsHide: true }).trim(); } catch {}
  fs.writeFileSync(path.join(reportDir, "summary.json"), JSON.stringify({ reference: "main", commit, role, unitOnly, results }, null, 2));
  fs.writeFileSync(path.join(reportDir, "SUMMARY.md"), `# Automated test results\n\nRole: ${role}\n\n| Suite / check | Result | Tests | Failed | Skipped |\n|---|---|---:|---:|---:|\n${results.map(r => `| ${r.label} | ${r.exitCode ? "FAIL" : "PASS"} | ${r.tests ?? "—"} | ${r.failed ?? "—"} | ${r.skipped ?? "—"} |`).join("\n")}\n`);
  console.log(`\n${failed.length ? "FAILED" : "PASSED"}: ${results.length} suites/checks. Results: ${reportDir}`);
  process.exitCode = interrupted ? 130 : failed.length ? 1 : 0;
}
