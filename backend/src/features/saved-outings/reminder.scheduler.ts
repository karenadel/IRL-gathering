import { prisma } from "../../config/prisma";
import { sendMail } from "../auth/mailer";
import { renderReminderEmail } from "./reminder-email.template";

const REMINDER_WINDOW_MS = 24 * 60 * 60 * 1000;
const SCHEDULER_INTERVAL_MS = 15 * 60 * 1000;

function reminderText(input: {
  studentName: string;
  title: string;
  startAt: Date;
  venueName: string;
  generalArea: string | null;
}): string {
  const dateTime = new Intl.DateTimeFormat("en-EG", {
    timeZone: "Africa/Cairo",
    dateStyle: "full",
    timeStyle: "short",
  }).format(input.startAt);

  return [
    `Hi ${input.studentName},`,
    "",
    `Reminder: ${input.title} starts within the next day.`,
    `When: ${dateTime}`,
    `Where: ${input.venueName}${input.generalArea ? `, ${input.generalArea}` : ""}`,
    "",
    "See you there!",
    "IRL Gathering",
  ].join("\n");
}

export async function processOutingReminders(): Promise<void> {
  const now = new Date();
  const windowEnd = new Date(now.getTime() + REMINDER_WINDOW_MS);
  const candidates = await prisma.savedOuting.findMany({
    where: {
      reminderEnabled: true,
      reminderSentAt: null,
      outing: {
        status: { not: "cancelled" },
        startAt: { gt: now, lte: windowEnd },
        host: { user: { deletedAt: null } },
      },
    },
    select: {
      studentId: true,
      outingId: true,
      student: { select: { user: { select: { fullName: true, email: true } } } },
      outing: {
        select: {
          title: true,
          startAt: true,
          venue: { select: { venueName: true, generalArea: true } },
        },
      },
    },
  });

  for (const candidate of candidates) {
    const claimedAt = new Date();
    const claimed = await prisma.savedOuting.updateMany({
      where: {
        studentId: candidate.studentId,
        outingId: candidate.outingId,
        reminderEnabled: true,
        reminderSentAt: null,
        outing: {
          status: { not: "cancelled" },
          startAt: { gt: claimedAt },
          host: { user: { deletedAt: null } },
        },
      },
      data: { reminderSentAt: claimedAt },
    });
    if (claimed.count === 0) continue;

    try {
      await sendMail({
        to: candidate.student.user.email,
        subject: `Reminder: ${candidate.outing.title}`,
        html: renderReminderEmail({
          studentName: candidate.student.user.fullName,
          title: candidate.outing.title,
          startAt: candidate.outing.startAt,
          venueName: candidate.outing.venue.venueName,
          generalArea: candidate.outing.venue.generalArea,
        }),
        text: reminderText({
          studentName: candidate.student.user.fullName,
          title: candidate.outing.title,
          startAt: candidate.outing.startAt,
          venueName: candidate.outing.venue.venueName,
          generalArea: candidate.outing.venue.generalArea,
        }),
      });
    } catch (error) {
      // Release only this scheduler's claim so a later cycle can retry.
      await prisma.savedOuting.updateMany({
        where: {
          studentId: candidate.studentId,
          outingId: candidate.outingId,
          reminderSentAt: claimedAt,
        },
        data: { reminderSentAt: null },
      });
      console.error("Outing reminder delivery failed", {
        studentId: candidate.studentId,
        outingId: candidate.outingId,
        error,
      });
    }
  }
}

export function startReminderScheduler(): () => void {
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try {
      await processOutingReminders();
    } catch (error) {
      console.error("Outing reminder scheduler failed", error);
    } finally {
      running = false;
    }
  };

  void run();
  const timer = setInterval(() => void run(), SCHEDULER_INTERVAL_MS);
  timer.unref();
  return () => clearInterval(timer);
}
