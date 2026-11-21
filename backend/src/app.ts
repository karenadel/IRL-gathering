import cors from "cors";
import express from "express";
import swaggerUi from "swagger-ui-express";
import { prisma } from "./config/prisma";
import { errorHandler, notFoundHandler } from "./middleware/error.middleware";
import { openApiDocument } from "./openapi";

export const app = express();

app.use(cors());
app.use(express.json());
app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(openApiDocument));

app.get("/health", (_request, response) => {
  response.status(200).json({ status: "ok" });
});

app.get("/api/db-health", async (_request, response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    response.status(200).json({ status: "database-ok" });
  } catch (error) {
    console.error("Database health check failed", error);
    response.status(503).json({ status: "database-unavailable" });
  }
});

app.use(notFoundHandler);
app.use(errorHandler);
