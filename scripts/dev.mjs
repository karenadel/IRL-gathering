import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const isWindows = process.platform === "win32";
const launcherEnv = { ...process.env };
const backendDirectory = path.join(projectRoot, "backend");
const frontendDirectory = path.join(projectRoot, "frontend");

process.loadEnvFile(path.join(backendDirectory, ".env"));

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const defaultDatabaseUrl = process.env.DATABASE_URL;

function databaseIdentity(connectionString) {
  const url = new URL(connectionString);
  if (!["postgres:", "postgresql:"].includes(url.protocol)) {
    throw new Error("Development requires PostgreSQL database URLs.");
  }
  // Neon pooled and direct URLs can identify the same database.
  const host = url.hostname.toLowerCase().replace(/-pooler(?=\.)/, "");
  return [host, url.port || "5432", url.pathname, url.searchParams.get("schema") ?? "public"].join(":");
}

if (
  !testDatabaseUrl ||
  !defaultDatabaseUrl ||
  process.env.TEST_DATABASE_ISOLATED !== "yes" ||
  databaseIdentity(testDatabaseUrl) === databaseIdentity(defaultDatabaseUrl)
) {
  throw new Error(
    "Development requires a distinct TEST_DATABASE_URL and TEST_DATABASE_ISOLATED=yes in backend/.env; refusing to start against the default database.",
  );
}

if (process.argv.includes("--check")) {
  console.log("Isolated test database configuration verified. No services started.");
  console.log("Frontend mode: development; port: 5173");
  process.exit(0);
}

// Keep local development and Prisma Studio on the same isolated database.
const backendEnv = {
  ...process.env,
  DATABASE_URL: testDatabaseUrl,
  TEST_DATABASE_ISOLATED: "yes",
  NEON_BRANCH: "isolated-test",
};

const services = [
  {
    name: "backend",
    command: "npm",
    args: ["run", "dev"],
    cwd: backendDirectory,
    env: backendEnv,
  },
  {
    name: "frontend",
    command: "npm",
    args: ["run", "dev", "--", "--port", "5173", "--strictPort"],
    cwd: frontendDirectory,
    env: launcherEnv,
  },
  {
    name: "prisma-studio",
    command: "npx",
    args: ["--no-install", "prisma", "studio", "--port", "5555", "--browser", "none"],
    cwd: backendDirectory,
    env: backendEnv,
  },
];

const children = services.map((service) => {
  const options = {
    cwd: service.cwd,
    env: service.env,
    stdio: "inherit",
  };

  // Windows resolves npm and npx through .cmd wrappers, which Node cannot
  // always spawn directly. Run the fixed command through cmd.exe instead.
  const childProcess = isWindows
    ? spawn([service.command, ...service.args].join(" "), {
        ...options,
        shell: true,
      })
    : spawn(service.command, service.args, options);

  return {
    name: service.name,
    process: childProcess,
  };
});

console.log(`
IRLG development services are starting:
  Database:       isolated test database
  Frontend:       http://localhost:5173
  Backend health: http://localhost:3000/health
  Swagger:        http://localhost:3000/api/docs/
  Prisma Studio:  http://localhost:5555

Press Ctrl+C to stop everything.
`);

let shuttingDown = false;

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;

  for (const child of children) {
    if (child.process.exitCode === null) {
      if (isWindows && child.process.pid) {
        // Also stop npm's Node descendants on Windows.
        spawn("taskkill", ["/pid", String(child.process.pid), "/T", "/F"], {
          stdio: "ignore",
        });
      } else {
        child.process.kill("SIGTERM");
      }
    }
  }

  process.exitCode = exitCode;
}

for (const child of children) {
  child.process.on("error", (error) => {
    console.error(`Failed to start ${child.name}: ${error.message}`);
    shutdown(1);
  });

  child.process.on("exit", (code, signal) => {
    if (shuttingDown) return;

    const reason = signal ? `signal ${signal}` : `exit code ${code}`;
    console.error(`${child.name} stopped unexpectedly (${reason}).`);
    shutdown(code ?? 1);
  });
}

process.on("SIGINT", () => shutdown());
process.on("SIGTERM", () => shutdown());
