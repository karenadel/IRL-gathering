import { rateLimit } from "express-rate-limit";
import type { Request } from "express";
import { env } from "../../config/env";

const tooManyRequests = {
  error: {
    code: "TOO_MANY_REQUESTS",
    message: "Too many requests. Try again later",
  },
};

// 30 per 15 mins
export const loginRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: tooManyRequests,
});

export const otpSendRateLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: env.otp.maxSendsPerHour,
  // requireAuth runs first, so each signed-in account gets its own OTP limit.
  keyGenerator: (request: Request) => String(request.auth?.user.userId),
  standardHeaders: true,
  legacyHeaders: false,
  message: tooManyRequests,
});

export const passwordResetRequestRateLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: tooManyRequests,
});

export const passwordResetActionRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: tooManyRequests,
});
