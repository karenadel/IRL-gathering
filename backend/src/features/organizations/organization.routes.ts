import { Router } from "express";
import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";
import type { AuthContext } from "../auth/middleware";
import { requireAuth, requireRole, requireVerifiedEmail } from "../auth/middleware";
import { optionalString, requiredString } from "../auth/validation";

export const organizationsRouter = Router();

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
