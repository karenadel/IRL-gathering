import { Router } from "express";
import type { AuthContext } from "../auth/middleware";
import {
  requireAuth,
  requireRole,
  requireVerifiedEmail,
} from "../auth/middleware";
import { outingIdFrom } from "../outings/outings.validation";
import {
  getOutingHistory,
  getParticipatingOutings,
  getSavedOutings,
  saveOuting,
  setOutingReminder,
  unsaveOuting,
} from "./saved-outings.service";
import {
  historyQueryFrom,
  participatingQueryFrom,
  reminderInputFrom,
  savedQueryFrom,
} from "./saved-outings.validation";

export const savedOutingsRouter = Router();

const studentAccess = [
  requireAuth,
  requireRole("student"),
  requireVerifiedEmail,
] as const;

savedOutingsRouter.get("/participating", ...studentAccess, async (request, response) => {
  const auth = request.auth as AuthContext;
  const result = await getParticipatingOutings(
    auth.user.userId,
    participatingQueryFrom(request.query),
  );
  response.status(200).json(result);
});

savedOutingsRouter.get("/saved", ...studentAccess, async (request, response) => {
  const auth = request.auth as AuthContext;
  const result = await getSavedOutings(
    auth.user.userId,
    savedQueryFrom(request.query),
  );
  response.status(200).json(result);
});

savedOutingsRouter.get("/history", ...studentAccess, async (request, response) => {
  const auth = request.auth as AuthContext;
  const result = await getOutingHistory(
    auth.user.userId,
    historyQueryFrom(request.query),
  );
  response.status(200).json(result);
});

savedOutingsRouter.put("/:outingId/save", ...studentAccess, async (request, response) => {
  const auth = request.auth as AuthContext;
  const result = await saveOuting(
    auth,
    outingIdFrom(request.params.outingId),
  );
  response.status(200).json(result);
});

savedOutingsRouter.delete("/:outingId/save", ...studentAccess, async (request, response) => {
  const auth = request.auth as AuthContext;
  await unsaveOuting(auth.user.userId, outingIdFrom(request.params.outingId));
  response.status(204).send();
});

savedOutingsRouter.patch(
  "/:outingId/save/reminder",
  ...studentAccess,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const { enabled } = reminderInputFrom(request.body);
    const result = await setOutingReminder(
      auth.user.userId,
      outingIdFrom(request.params.outingId),
      enabled,
    );
    response.status(200).json(result);
  },
);
