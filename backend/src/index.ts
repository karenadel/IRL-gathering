import { env } from "./config/env";
import { app } from "./app";
import { disconnectPrisma } from "./config/prisma";
import { ensureReferenceInterests } from "./features/catalog/bootstrap";
import { startReminderScheduler } from "./features/saved-outings/reminder.scheduler";

const server = app.listen(env.port, () => {
  console.log(`Backend listening on http://localhost:${env.port}`);
  void ensureReferenceInterests().catch((error) => {
    console.error("Failed to bootstrap reference interests", error);
  });
});
const stopReminderScheduler = startReminderScheduler();

const shutdown = async (signal: string): Promise<void> => {
  console.log(`Received ${signal}; closing backend`);
  stopReminderScheduler();

  server.close(async () => {
    await disconnectPrisma();
    process.exit(0);
  });
};

process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));
