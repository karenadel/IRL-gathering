
import { Router } from "express";
import type { AuthContext } from "../auth/middleware";
import {
  requireAuth,
  requireRole,
  requireVerifiedEmail,
} from "../auth/middleware";
import {
  acceptSeatRequest,
  cancelOwnSeatRequest,
  cancelRide,
  closeRide,
  createRide,
  getMyCarpools,
  listCarpoolNotifications,
  getRideRequests,
  getRides,
  rejectSeatRequest,
  requestSeat,
  setDriverContactConsent,
  setPassengerContactConsent,
  updateRide,
} from "./carpool.service";
import {
  consentFrom,
  createRideInputFrom,
  myCarpoolsQueryFrom,
  outingIdFrom,
  requestListQueryFrom,
  rideIdFrom,
  rideListQueryFrom,
  studentIdFrom,
  updateRideInputFrom,
} from "./carpool.validation";

export const carpoolRouter = Router();
export const myCarpoolsRouter = Router();

const studentAccess = [
  requireAuth,
  requireRole("student"),
  requireVerifiedEmail,
] as const;

myCarpoolsRouter.get("/mine", ...studentAccess, async (request, response) => {
  const auth = request.auth as AuthContext;
  const result = await getMyCarpools(
    auth,
    myCarpoolsQueryFrom(request.query),
  );
  response.status(200).json(result);
});

carpoolRouter.get(
  "/carpool/notifications",
  ...studentAccess,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    response.json({ notifications: await listCarpoolNotifications(auth.user.userId) });
  },
);

carpoolRouter.get(
  "/:outingId/carpool/rides",
  ...studentAccess,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const result = await getRides(
      auth.user.userId,
      outingIdFrom(request.params.outingId),
      rideListQueryFrom(request.query),
    );
    response.status(200).json(result);
  },
);

carpoolRouter.post(
  "/:outingId/carpool/rides",
  ...studentAccess,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const result = await createRide(
      auth.user.userId,
      outingIdFrom(request.params.outingId),
      createRideInputFrom(request.body),
    );
    response.status(201).json(result);
  },
);

carpoolRouter.patch(
  "/:outingId/carpool/rides/:rideId",
  ...studentAccess,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const result = await updateRide(
      auth.user.userId,
      outingIdFrom(request.params.outingId),
      rideIdFrom(request.params.rideId),
      updateRideInputFrom(request.body),
    );
    response.status(200).json(result);
  },
);

carpoolRouter.patch(
  "/:outingId/carpool/rides/:rideId/close",
  ...studentAccess,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const result = await closeRide(
      auth.user.userId,
      outingIdFrom(request.params.outingId),
      rideIdFrom(request.params.rideId),
    );
    response.status(200).json(result);
  },
);

carpoolRouter.patch(
  "/:outingId/carpool/rides/:rideId/cancel",
  ...studentAccess,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const result = await cancelRide(
      auth.user.userId,
      outingIdFrom(request.params.outingId),
      rideIdFrom(request.params.rideId),
    );
    response.status(200).json(result);
  },
);

carpoolRouter.post(
  "/:outingId/carpool/rides/:rideId/requests",
  ...studentAccess,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const result = await requestSeat(
      auth.user.userId,
      outingIdFrom(request.params.outingId),
      rideIdFrom(request.params.rideId),
    );
    response.status(201).json(result);
  },
);

carpoolRouter.delete(
  "/:outingId/carpool/rides/:rideId/requests/me",
  ...studentAccess,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    await cancelOwnSeatRequest(
      auth.user.userId,
      outingIdFrom(request.params.outingId),
      rideIdFrom(request.params.rideId),
    );
    response.status(204).send();
  },
);

carpoolRouter.get(
  "/:outingId/carpool/rides/:rideId/requests",
  ...studentAccess,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const result = await getRideRequests(
      auth.user.userId,
      outingIdFrom(request.params.outingId),
      rideIdFrom(request.params.rideId),
      requestListQueryFrom(request.query),
    );
    response.status(200).json(result);
  },
);

carpoolRouter.patch(
  "/:outingId/carpool/rides/:rideId/requests/me/contact-consent",
  ...studentAccess,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const result = await setPassengerContactConsent(
      auth.user.userId,
      outingIdFrom(request.params.outingId),
      rideIdFrom(request.params.rideId),
      consentFrom(request.body?.consent),
    );
    response.status(200).json(result);
  },
);

carpoolRouter.patch(
  "/:outingId/carpool/rides/:rideId/requests/:studentId/contact-consent",
  ...studentAccess,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const result = await setDriverContactConsent(
      auth.user.userId,
      outingIdFrom(request.params.outingId),
      rideIdFrom(request.params.rideId),
      studentIdFrom(request.params.studentId),
      consentFrom(request.body?.consent),
    );
    response.status(200).json(result);
  },
);

carpoolRouter.patch(
  "/:outingId/carpool/rides/:rideId/requests/:studentId/accept",
  ...studentAccess,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const result = await acceptSeatRequest(
      auth.user.userId,
      outingIdFrom(request.params.outingId),
      rideIdFrom(request.params.rideId),
      studentIdFrom(request.params.studentId),
    );
    response.status(200).json(result);
  },
);

carpoolRouter.patch(
  "/:outingId/carpool/rides/:rideId/requests/:studentId/reject",
  ...studentAccess,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const result = await rejectSeatRequest(
      auth.user.userId,
      outingIdFrom(request.params.outingId),
      rideIdFrom(request.params.rideId),
      studentIdFrom(request.params.studentId),
    );
    response.status(200).json(result);
  },
);
