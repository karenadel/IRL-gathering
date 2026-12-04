import { Router, type NextFunction, type Request, type Response } from "express";
import multer from "multer";
import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";
import type { AuthContext } from "../auth/middleware";
import { requireAuth, requireRole, requireVerifiedEmail } from "../auth/middleware";
import { optionalString, requiredString } from "../auth/validation";
import {
  deleteOrganizationLogo,
  uploadOrganizationLogo,
} from "./logo.service";

export const organizationsRouter = Router();

const LOGO_MAX_BYTES = 2 * 1024 * 1024;
const LOGO_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const logoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: LOGO_MAX_BYTES, files: 1 },
  fileFilter: (_request, file, callback) => {
    if (!LOGO_MIME_TYPES.has(file.mimetype)) {
      callback(
        new AppError(
          400,
          "INVALID_LOGO",
          "Logo must be a PNG, JPEG or WebP image",
        ),
      );
      return;
    }
    callback(null, true);
  },
});

function receiveLogo(
  request: Request,
  response: Response,
  next: NextFunction,
): void {
  logoUpload.single("logo")(request, response, (error) => {
    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      next(new AppError(400, "LOGO_TOO_LARGE", "Logo must be 2 MB or smaller"));
      return;
    }
    next(error);
  });
}

type OrganizationPayload = {
  organizationName: string;
  organizationType: string;
  description: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  logoUrl: string | null;
};

function organizationPayload(input: Record<string, unknown>): OrganizationPayload {
  const contactEmail = optionalString(input.contactEmail, "contactEmail", 254);
  if (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
    throw new AppError(400, "VALIDATION_ERROR", "contactEmail must be a valid email");
  }

  return {
    organizationName: requiredString(input.organizationName, "organizationName", 200),
    organizationType: requiredString(input.organizationType, "organizationType", 80),
    description: optionalString(input.description, "description", 2000),
    contactEmail,
    contactPhone: optionalString(input.contactPhone, "contactPhone", 40),
    logoUrl: optionalString(input.logoUrl, "logoUrl", 500),
  };
}

type OrganizationUpdatePayload = Partial<OrganizationPayload>;

function organizationUpdatePayload(
  input: Record<string, unknown>,
): OrganizationUpdatePayload {
  const allowedFields = new Set([
    "organizationName",
    "organizationType",
    "description",
    "contactEmail",
    "contactPhone",
  ]);
  const fields = Object.keys(input);
  if (fields.length === 0) {
    throw new AppError(400, "VALIDATION_ERROR", "Provide at least one field to update");
  }
  if (fields.some((field) => !allowedFields.has(field))) {
    throw new AppError(400, "VALIDATION_ERROR", "Request contains an unknown field");
  }

  const data: OrganizationUpdatePayload = {};
  if ("organizationName" in input) {
    data.organizationName = requiredString(
      input.organizationName,
      "organizationName",
      200,
    );
  }
  if ("organizationType" in input) {
    data.organizationType = requiredString(
      input.organizationType,
      "organizationType",
      80,
    );
  }
  if ("description" in input) {
    data.description = optionalString(input.description, "description", 2000);
  }
  if ("contactEmail" in input) {
    const contactEmail = optionalString(input.contactEmail, "contactEmail", 254);
    if (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "contactEmail must be a valid email",
      );
    }
    data.contactEmail = contactEmail;
  }
  if ("contactPhone" in input) {
    data.contactPhone = optionalString(input.contactPhone, "contactPhone", 40);
  }
  return data;
}

function toOrganizationDto(organization: {
  organizationId: number;
  organizationName: string;
  organizationType: string;
  description: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  logoUrl: string | null;
}) {
  return {
    id: String(organization.organizationId),
    organizationName: organization.organizationName,
    organizationType: organization.organizationType,
    description: organization.description,
    contactEmail: organization.contactEmail,
    contactPhone: organization.contactPhone,
    logoUrl: organization.logoUrl,
  };
}

organizationsRouter.get(
  "/me",
  requireAuth,
  requireRole("organizer"),
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const organization = await prisma.organization.findUnique({
      where: { organizerId: auth.user.userId },
    });

    if (!organization) {
      throw new AppError(404, "NOT_FOUND", "No organization profile yet");
    }

    response.status(200).json({ organization: toOrganizationDto(organization) });
  },
);

organizationsRouter.post(
  "/me",
  requireAuth,
  requireRole("organizer"),
  requireVerifiedEmail,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const input = organizationPayload(
      (request.body as Record<string, unknown> | undefined) ?? {},
    );

    const existing = await prisma.organization.findUnique({
      where: { organizerId: auth.user.userId },
      select: { organizationId: true },
    });
    if (existing) {
      throw new AppError(409, "ORGANIZATION_EXISTS", "This organizer already has a profile");
    }

    try {
      const organization = await prisma.organization.create({
        data: { organizerId: auth.user.userId, ...input },
      });

      response.status(201).json({ organization: toOrganizationDto(organization) });
    } catch (error) {
      if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
        throw new AppError(409, "ORGANIZATION_EXISTS", "This organizer already has a profile");
      }
      throw error;
    }
  },
);

organizationsRouter.patch(
  "/me",
  requireAuth,
  requireRole("organizer"),
  requireVerifiedEmail,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const data = organizationUpdatePayload(
      (request.body as Record<string, unknown> | undefined) ?? {},
    );

    const existing = await prisma.organization.findUnique({
      where: { organizerId: auth.user.userId },
      select: { organizationId: true },
    });
    if (!existing) {
      throw new AppError(404, "NOT_FOUND", "No organization profile yet");
    }

    const organization = await prisma.organization.update({
      where: { organizationId: existing.organizationId },
      data,
    });
    response.status(200).json({ organization: toOrganizationDto(organization) });
  },
);

organizationsRouter.put(
  "/me/logo",
  requireAuth,
  requireRole("organizer"),
  requireVerifiedEmail,
  receiveLogo,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    if (!request.file) {
      throw new AppError(400, "LOGO_REQUIRED", "Provide a logo file");
    }

    const organization = await prisma.organization.findUnique({
      where: { organizerId: auth.user.userId },
      select: { organizationId: true },
    });
    if (!organization) {
      throw new AppError(
        409,
        "ORGANIZATION_REQUIRED",
        "Create the organization profile before uploading its logo",
      );
    }

    const logoUrl = await uploadOrganizationLogo(
      organization.organizationId,
      request.file.buffer,
    );
    await prisma.organization.update({
      where: { organizationId: organization.organizationId },
      data: { logoUrl },
    });

    response.status(200).json({ logoUrl });
  },
);

organizationsRouter.delete(
  "/me/logo",
  requireAuth,
  requireRole("organizer"),
  requireVerifiedEmail,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const organization = await prisma.organization.findUnique({
      where: { organizerId: auth.user.userId },
      select: { organizationId: true, logoUrl: true },
    });
    if (!organization) {
      throw new AppError(404, "NOT_FOUND", "No organization profile yet");
    }

    if (organization.logoUrl) {
      await deleteOrganizationLogo(organization.organizationId);
      await prisma.organization.update({
        where: { organizationId: organization.organizationId },
        data: { logoUrl: null },
      });
    }

    response.status(204).send();
  },
);
