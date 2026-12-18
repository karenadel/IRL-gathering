import { prisma } from "../../config/prisma";

type FeedEvent = {
  id: string;
  kind: "announcement_report_decided" | "announcement_removed" | "student_venue_created" | "moderator_application_decided";
  title: string;
  occurredAt: Date;
  href: string;
  decision?: string;
};

const FEED_LIMIT = 30;

function newest(events: FeedEvent[]) {
  return events
    .sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime() || a.id.localeCompare(b.id))
    .slice(0, FEED_LIMIT);
}

export async function organizerEvents(organizerId: number) {
  const [reports, removed] = await Promise.all([
    prisma.report.findMany({
      where: {
        targetAnnouncement: { createdByOrganizerId: organizerId },
        decidedAt: { not: null },
      },
      select: {
        reportId: true,
        decisionType: true,
        decidedAt: true,
        targetAnnouncementId: true,
        targetAnnouncement: { select: { title: true } },
      },
      orderBy: [{ decidedAt: "desc" }, { reportId: "desc" }],
      take: FEED_LIMIT,
    }),
    prisma.announcement.findMany({
      where: {
        createdByOrganizerId: organizerId,
        deletedAt: { not: null },
        // The organizer's own delete is not a moderation notification.
        deletedByUserId: { not: organizerId },
      },
      select: { announcementId: true, title: true, deletedAt: true },
      orderBy: [{ deletedAt: "desc" }, { announcementId: "desc" }],
      take: FEED_LIMIT,
    }),
  ]);

  const events: FeedEvent[] = [
    ...reports
      .filter((report) => report.decidedAt !== null && report.decisionType !== null &&
        report.targetAnnouncementId !== null)
      .map((report) => ({
        id: `announcement-report:${report.reportId}:decided`,
        kind: "announcement_report_decided" as const,
        title: report.targetAnnouncement?.title ?? "Announcement",
        occurredAt: report.decidedAt!,
        href: `/organizer/announcements`,
        decision: report.decisionType!,
      })),
    ...removed
      .filter((announcement) => announcement.deletedAt !== null)
      .map((announcement) => ({
        id: `announcement:${announcement.announcementId}:removed`,
        kind: "announcement_removed" as const,
        title: announcement.title,
        occurredAt: announcement.deletedAt!,
        href: "/organizer/announcements",
      })),
  ];
  return { events: newest(events) };
}

export async function moderatorEvents(moderatorId: number, approved: boolean) {
  const [application, venues] = await Promise.all([
    prisma.moderator.findUnique({
      where: { userId: moderatorId },
      select: { approvalStatus: true, decidedAt: true },
    }),
    approved
      ? prisma.venue.findMany({
          where: { createdByStudentId: { not: null }, createdAt: { not: null } },
          select: { venueId: true, venueName: true, createdAt: true },
          orderBy: [{ createdAt: "desc" }, { venueId: "desc" }],
          take: FEED_LIMIT,
        })
      : Promise.resolve([]),
  ]);

  const events: FeedEvent[] = venues
    .filter((venue) => venue.createdAt !== null)
    .map((venue) => ({
      id: `student-venue:${venue.venueId}:created`,
      kind: "student_venue_created",
      title: venue.venueName,
      occurredAt: venue.createdAt!,
      href: "/moderator/venues",
    }));

  if (application?.decidedAt &&
    ["approved", "rejected"].includes(application.approvalStatus)) {
    events.push({
      id: `moderator-application:${moderatorId}:decided`,
      kind: "moderator_application_decided",
      title: "Moderator application",
      occurredAt: application.decidedAt,
      href: application.approvalStatus === "rejected" ? "/moderator-rejected" : "/moderator/overview",
      decision: application.approvalStatus,
    });
  }
  return { events: newest(events) };
}
