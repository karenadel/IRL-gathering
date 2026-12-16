import type { NextFunction, Request, Response } from "express";
import { AppError } from "../shared/errors";
import multer from "multer";
export function notFoundHandler(request: Request, response: Response): void {
  response.status(404).json({
    error: {
      code: "NOT_FOUND",
      message: `No route for ${request.method} ${request.path}`,
    },
  });
}

export function errorHandler(
  error: unknown,
  _request: Request,
  response: Response,
  _next: NextFunction,
): void {
  if (
    error instanceof SyntaxError &&
    "status" in error &&
    error.status === 400 &&
    "body" in error
  ) {
    response.status(400).json({
      error: {
        code: "INVALID_JSON",
        message: "Invalid JSON body",
      },
    });
    return;
  }

  if (error instanceof multer.MulterError) {
    response.status(400).json({
      error: {
        code:
          error.code === "LIMIT_FILE_SIZE"
            ? "IMAGE_TOO_LARGE"
            : "INVALID_IMAGE_UPLOAD",
        message:
          error.code === "LIMIT_FILE_SIZE"
            ? "Image cannot exceed 5 MB"
            : "Invalid image upload",
      },
    });
    return;
  }

  if (error instanceof AppError) {
    response.status(error.status).json({
      error: {
        code: error.code,
        message: error.message,
      },
    });
    return;
  }

  // A catalog item may become inactive between an API pre-check and its
  // insert. Database triggers serialize the write; report that race as a
  // conflict instead of leaking a generic server error.
  if (error instanceof Error &&
    /Interest is not available|Venue is not available/.test(error.message)) {
    const interest = error.message.includes("Interest is not available");
    response.status(409).json({ error: {
      code: interest ? "INTEREST_UNAVAILABLE" : "VENUE_UNAVAILABLE",
      message: interest ? "Interest is inactive" : "Venue is inactive",
    } });
    return;
  }

  console.error("Unhandled error", error);
  response.status(500).json({
    error: {
      code: "INTERNAL_ERROR",
      message: "Internal server error",
    },
  });
}
