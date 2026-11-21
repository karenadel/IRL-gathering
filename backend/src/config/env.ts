import "dotenv/config";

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

export const env = {
  databaseUrl: required("DATABASE_URL"),
  port: portFrom(process.env.PORT),
  nodeEnv: process.env.NODE_ENV ?? "development",
} as const;
