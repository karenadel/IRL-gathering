import { Router } from "express";
import { requireAuth, requireRole } from "../auth/middleware";
import {
  getOutingActivityReport,
  getOutingStatistics,
  getParticipationReport,
} from "./reporting.service";
import {
  outingActivityReportQueryFrom,
  participationReportQueryFrom,
} from "./reporting.validation";

export const reportingRouter = Router();

const administratorAccess = [
  requireAuth,
  requireRole("administrator"),
] as const;

reportingRouter.get(
  "/statistics/outings",
  ...administratorAccess,
  async (_request, response) => {
    response.status(200).json(await getOutingStatistics());
  },
);

reportingRouter.get(
  "/reports/participation",
  ...administratorAccess,
  async (request, response) => {
    response
      .status(200)
      .json(
        await getParticipationReport(
          participationReportQueryFrom(request.query),
        ),
      );
  },
);

reportingRouter.get(
  "/reports/outings",
  ...administratorAccess,
  async (request, response) => {
    response
      .status(200)
      .json(
        await getOutingActivityReport(
          outingActivityReportQueryFrom(request.query),
        ),
      );
  },
);
