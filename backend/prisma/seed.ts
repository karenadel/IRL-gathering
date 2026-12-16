import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  PrismaClient,
  type User,
  type Interest,
  type Venue,
  type Outing,
  type Organization,
  type Badge,
  type Quest,
} from "../generated/prisma/client";

// Repeatable F00 seed.
//   SEED_MODE=bootstrap  reference data + initial administrator (default)
//   SEED_MODE=demo       reference data + administrator + fictional demo dataset
// Never sends email, never creates sessions/OTP/password-reset rows, never
// overwrites an existing password or user-edited record.

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("DATABASE_URL is required");
  process.exit(1);
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

const mode = (process.env.SEED_MODE ?? "bootstrap").toLowerCase();
if (mode !== "bootstrap" && mode !== "demo") {
  console.error(`SEED_MODE must be "bootstrap" or "demo" (got "${mode}")`);
  process.exit(1);
}

// Demo credentials must come from the operator, not a shared default.
const demoPassword = process.env.SEED_DEMO_PASSWORD;
const databaseIdentity = (raw: string) => {
  const url = new URL(raw);
  return [
    url.hostname.replace(/-pooler(?=\.)/, "").toLowerCase(),
    url.port, url.pathname, url.searchParams.get("schema") ?? "public",
  ].join(":");
};
if (
  mode === "demo" &&
  (!demoPassword ||
    process.env.SEED_DEMO_ISOLATED !== "yes" ||
    process.env.TEST_DATABASE_ISOLATED !== "yes" ||
    !process.env.TEST_DATABASE_URL ||
    databaseIdentity(connectionString) !== databaseIdentity(process.env.TEST_DATABASE_URL) ||
    (process.env.NEON_BRANCH ?? "").toLowerCase() === "production")
) {
  throw new Error(
    "Demo seed requires a private password, SEED_DEMO_ISOLATED=yes, TEST_DATABASE_ISOLATED=yes and DATABASE_URL matching TEST_DATABASE_URL on a non-production branch",
  );
}
// Keep each demo dataset separate from existing or user-edited sample records.
const demoNamespace = process.env.SEED_DEMO_NAMESPACE ?? "demo-v2";
if (!/^[a-z0-9-]{1,40}$/.test(demoNamespace)) {
  throw new Error("SEED_DEMO_NAMESPACE must contain 1–40 lowercase letters, digits or hyphens");
}
const demoLabel = (value: string) => `[${demoNamespace}] ${value}`;
const demoEmail = (email: string) => `${demoNamespace}.${email}`;
const referenceNow = new Date(process.env.SEED_REFERENCE_DATE ?? Date.now());
if (Number.isNaN(referenceNow.getTime())) throw new Error("Invalid SEED_REFERENCE_DATE");
const day = 24 * 60 * 60 * 1000;
const at = (offsetDays: number) =>
  new Date(referenceNow.getTime() + offsetDays * day);

async function findOrCreate<T>(
  find: () => Promise<T | null>,
  create: () => Promise<T>,
): Promise<T> {
  const existing = await find();
  return existing ?? create();
}

type AccountInput = {
  email: string;
  fullName: string;
  role: "student" | "organizer" | "moderator" | "administrator";
  passwordHash: string;
  gender: string;
  contact: string;
  emailVerified?: boolean;
  accountState?: string;
  student?: { academicYear: number; onboardingCompletedAt?: Date | null };
  moderator?: {
    approvalStatus: "pending" | "approved" | "rejected";
    createdByAdminId?: number | null;
    decidedByAdminId?: number | null;
    decidedAt?: Date | null;
    decisionReason?: string | null;
  };
  administrator?: { createdByAdminId?: number | null; isAbsolute?: boolean };
};

/** Upsert User + exactly one subtype in one transaction (deferred role check). */
async function ensureAccount(input: AccountInput) {
  if (mode === "demo" && input.email !== process.env.SEED_ADMIN_EMAIL) {
    input = { ...input, email: demoEmail(input.email) };
  }
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.upsert({
      where: { email: input.email },
      update: {},
      create: {
        fullName: input.fullName,
        email: input.email,
        passwordHash: input.passwordHash,
        gender: input.gender,
        contact: input.contact,
        role: input.role,
        accountState: input.accountState ?? "active",
        emailVerifiedAt: input.emailVerified ? referenceNow : null,
      },
    });

    if (user.role !== input.role || user.deletedAt || user.accountState !== "active") {
      throw new Error(`Existing seed account ${input.email} has changed role or is unavailable; use a new demo namespace`);
    }

    switch (input.role) {
      case "student":
        await tx.student.upsert({
          where: { userId: user.userId },
          update: {},
          create: {
            userId: user.userId,
            academicYear: input.student?.academicYear ?? 1,
            onboardingCompletedAt: input.student?.onboardingCompletedAt ?? null,
          },
        });
        break;
      case "organizer":
        await tx.organizer.upsert({
          where: { userId: user.userId },
          update: {},
          create: { userId: user.userId },
        });
        break;
      case "moderator": {
        const m = input.moderator;
        if (!m)
          throw new Error(`moderator details required for ${input.email}`);
        await tx.moderator.upsert({
          where: { userId: user.userId },
          update: {},
          create: {
            userId: user.userId,
            approvalStatus: m.approvalStatus,
            createdByAdminId: m.createdByAdminId ?? null,
            decidedAt: m.decidedAt ?? null,
            decidedByAdminId: m.decidedByAdminId ?? null,
            decisionReason: m.decisionReason ?? null,
          },
        });
        break;
      }
      case "administrator":
        await tx.administrator.upsert({
          where: { userId: user.userId },
          update: {},
          create: {
            userId: user.userId,
            createdByAdminId: input.administrator?.createdByAdminId ?? null,
            isAbsolute: input.administrator?.isAbsolute ?? false,
          },
        });
        break;
    }

    return user;
  });
}

const interestSeed = [
  ["Football", "Sports"],
  ["Basketball", "Sports"],
  ["Hiking", "Outdoors"],
  ["Photography", "Arts"],
  ["Board Games", "Social"],
  ["Coding", "Technology"],
  ["Music", "Arts"],
  ["Volunteering", "Community"],
  ["Food Tours", "Social"],
  ["Museums", "Culture"],
  ["Tennis", "Sports"],
  ["Swimming", "Sports"],
  ["Cycling", "Outdoors"],
  ["Camping", "Outdoors"],
  ["Painting", "Arts"],
  ["Pottery", "Arts"],
  ["Robotics", "Technology"],
  ["Reading", "Culture"],
  ["Cooking", "Social"],
  ["Debating", "Community"],
] as const;

const venueSeed = [
  ["Cairo Stadium Park", "Nasr City", "Sample meetup point, Nasr City"],
  ["Wadi Degla Protectorate", "Maadi", "Sample meetup point, Maadi"],
  ["Zamalek Art Gallery", "Zamalek", "Sample meetup point, Zamalek"],
  ["Rawabet Townhouse", "Downtown", "Sample meetup point, Downtown"],
  ["Bibliotheca Alexandrina", "Alexandria", "Sample meetup point, Alexandria"],
  ["Al Azhar Park", "Salah Salem", "Sample meetup point, Cairo"],
  ["Cairo Festival City", "New Cairo", "Sample meetup point, New Cairo"],
  ["Maadi Corniche", "Maadi", "Sample meetup point, Maadi"],
  ["Orman Botanical Garden", "Giza", "Sample garden meeting gate, Giza"],
  ["Cairo University Library", "Giza", "Sample library entrance, Giza"],
  ["Dokki Sports Centre", "Dokki", "Sample sports hall entrance, Dokki"],
  ["Heliopolis Community Hall", "Heliopolis", "Sample community hall, Heliopolis"],
  ["Nasr City Board Game Cafe", "Nasr City", "Sample board game cafe, Nasr City"],
  ["Garden City Reading Room", "Garden City", "Sample reading room, Garden City"],
  ["New Cairo Makerspace", "New Cairo", "Sample workshop entrance, New Cairo"],
  ["Zamalek Pottery Studio", "Zamalek", "Sample art studio entrance, Zamalek"],
  ["Downtown Culture Centre", "Downtown", "Sample cultural hall, Downtown"],
  ["Manial Riverside Park", "Manial", "Sample riverside meeting gate, Manial"],
  ["Sheikh Zayed Cycling Hub", "Sheikh Zayed", "Sample cycling meeting point, Sheikh Zayed"],
  ["October Community Kitchen", "6th of October", "Sample cooking classroom, 6th of October"],
] as const;

const studentNames = [
  "Yasmine Hassan",
  "Omar Khaled",
  "Nour Adel",
  "Ali Mostafa",
  "Salma Ibrahim",
  "Youssef Tarek",
  "Mariam Fathy",
  "Hassan Nabil",
  "Dina Sherif",
  "Karim Walid",
  "Aya Mahmoud",
  "Mohamed Ayman",
  "Farida Gamal",
  "Mostafa Hazem",
  "Rana Ehab",
  "Amr Sobhy",
  "Laila Hany",
  "Tamer Fouad",
  "Hoda Kamel",
  "Ziad Ashraf",
  "Menna Hesham",
  "Ahmed Ragab",
  "Sara Magdy",
  "Khalid Osama",
] as const;

const outingTitles = [
  "Sunset football match",
  "Pickup basketball evening",
  "Desert trail hike",
  "Golden hour photo walk",
  "Board game night",
  "Intro to TypeScript workshop",
  "Open mic acoustic night",
  "Nile cleanup volunteering",
  "Downtown food crawl",
  "Islamic Cairo museum tour",
  "Morning stadium run",
  "Weekend hiking trip",
  "Street photography jam",
  "Catan tournament",
  "Hack night",
  "Jazz listening session",
  "Community tutoring session",
  "Koshary tasting tour",
  "Coptic Museum visit",
  "Five-a-side football",
  "Rooftop yoga",
  "Film photography basics",
  "Quiz night",
  "Campus coding sprint",
] as const;

async function ensureReferenceData(adminUserId?: number) {
  const interests: Interest[] = [];
  for (const [interestName, interestCategory] of interestSeed) {
    interests.push(
      await findOrCreate(
        () => prisma.interest.findFirst({ where: { interestName: { equals: interestName, mode: "insensitive" } } }),
        () =>
          prisma.interest.create({ data: { interestName, interestCategory, createdByAdminId: adminUserId } }),
      ),
    );
  }

  const venues: Venue[] = [];
  for (const [venueName, generalArea, address] of venueSeed) {
    venues.push(
      await findOrCreate(
        () => prisma.venue.findFirst({ where: { venueName } }),
        () =>
          prisma.venue.create({ data: { venueName, generalArea, address, createdByAdminId: adminUserId, createdAt: referenceNow } }),
      ),
    );
  }

  return {
    interests: mode === "demo" ? interests.filter((interest) => interest.isActive) : interests,
    venues: mode === "demo" ? venues.filter((venue) => venue.isActive) : venues,
  };
}

async function ensureAdministrator() {
  const email = process.env.SEED_ADMIN_EMAIL;
  const password = process.env.SEED_ADMIN_PASSWORD;
  const fullName = process.env.SEED_ADMIN_NAME ?? "IRL Administrator";
  const gender = process.env.SEED_ADMIN_GENDER;
  const contact = process.env.SEED_ADMIN_CONTACT;

  if (email && password) {
    if (!gender || !contact) {
      throw new Error("SEED_ADMIN_GENDER and SEED_ADMIN_CONTACT are required with admin credentials");
    }
    const existing = await prisma.user.findUnique({ where: { email } });

    if (existing) {
      // Never overwrite an existing password.
      if (existing.role !== "administrator" || existing.accountState !== "active" || existing.deletedAt) {
        throw new Error("SEED_ADMIN_EMAIL must identify an active administrator");
      }
      return existing;
    }

    // Only an empty installation gets its first absolute admin from this seed.
    // Existing administrators require an explicit, reviewed designation.
    const firstAdmin = (await prisma.administrator.count()) === 0;
    return ensureAccount({
      email,
      fullName,
      role: "administrator",
      passwordHash: await bcrypt.hash(password, 12),
      gender,
      contact,
      emailVerified: true,
      administrator: { isAbsolute: firstAdmin },
    });
  }

  if (mode === "demo") {
    const existing = await prisma.user.findUnique({ where: { email: demoEmail("admin@irlg.test") } });
    const firstAdmin = !existing && (await prisma.administrator.count()) === 0;
    return ensureAccount({
      email: "admin@irlg.test",
      fullName,
      role: "administrator",
      passwordHash: await bcrypt.hash(demoPassword!, 12),
      gender: "female",
      contact: "+201000000001",
      emailVerified: true,
      administrator: { isAbsolute: firstAdmin },
    });
  }

  console.warn(
    "Skipped administrator: set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD.",
  );

  return null;
}

async function seedDemo(adminUserId: number) {
  const { interests, venues } = await ensureReferenceData(adminUserId);
  if (!interests.length || !venues.length) throw new Error("Demo requires active interests and venues");
  const passwordHash = await bcrypt.hash(demoPassword!, 12);

  // --- Students ---------------------------------------------------------
  const students: User[] = [];
  for (let i = 0; i < studentNames.length; i += 1) {
    const n = i + 1;
    const user = await ensureAccount({
      email: `student${String(n).padStart(2, "0")}@eng-st.cu.edu.eg`,
      fullName: studentNames[i],
      role: "student",
      passwordHash,
      gender: i % 2 === 0 ? "female" : "male",
      contact: `+2010000${String(1000 + n).slice(-4)}`,
      emailVerified: true,
      student: {
        academicYear: (i % 4) + 1,
        onboardingCompletedAt: referenceNow,
      },
    });
    students.push(user);
  }

  // Never replace an existing account password just to support a demo.
  // These two dedicated accounts instead use the operator's private demo
  // password on first creation, without affecting any existing user.
  await ensureAccount({
    email: "demo.admin@irlg.test",
    fullName: "IRL Demo Administrator",
    role: "administrator",
    passwordHash,
    gender: "female",
    contact: "+201000009901",
    emailVerified: true,
    administrator: { createdByAdminId: adminUserId, isAbsolute: false },
  });
  const demoStudent = await ensureAccount({
    email: "demo.student@eng-st.cu.edu.eg",
    fullName: "IRL Demo Explorer",
    role: "student",
    passwordHash,
    gender: "female",
    contact: "+201000009902",
    emailVerified: true,
    student: { academicYear: 2, onboardingCompletedAt: referenceNow },
  });

  // Interests: 3 per student, rotating.
  for (let i = 0; i < students.length; i += 1) {
    for (let k = 0; k < 3; k += 1) {
      const interest = interests[(i + k * 3) % interests.length];
      await prisma.studentInterest.upsert({
        where: {
          studentId_interestId: {
            studentId: students[i].userId,
            interestId: interest.interestId,
          },
        },
        update: {},
        create: {
          studentId: students[i].userId,
          interestId: interest.interestId,
          selectedAt: at(-30 + k),
        },
      });
    }
  }

  // --- Organizers and organizations ------------------------------------
  const organizerSpecs = [
    {
      email: "organizer01@irlg.test",
      fullName: "Nadia Fouad",
      name: "Cairo Tech Community",
      type: "Technology",
      description: "Student tech talks and workshops.",
    },
    {
      email: "organizer02@irlg.test",
      fullName: "Sherif Amin",
      name: "Campus Arts Society",
      type: "Arts",
      description: "Music, photography and museum meetups.",
    },
    ...([
      ["Nile Clean-Up Circle", "Volunteering", "Weekend river clean-ups and sustainability meetups."],
      ["Cairo Makers Lab", "Technology", "Hands-on electronics and maker workshops."],
      ["Campus Running Crew", "Sports", "Inclusive morning runs for all experience levels."],
      ["Book Exchange Society", "Education", "Student book swaps and reading discussions."],
      ["University Debate Forum", "Education", "Open debates and public speaking practice."],
      ["Film Photography Collective", "Arts", "Photo walks, darkroom basics and exhibitions."],
      ["Egyptian Heritage Walks", "Culture", "Guided visits to historic neighbourhoods."],
      ["Open Source Students", "Technology", "Collaborative programming and code reviews."],
      ["Women in Engineering Circle", "Education", "Mentoring and technical talks for engineering students."],
      ["Campus Board Games Club", "Social", "Friendly tabletop evenings and tournaments."],
      ["Green Campus Initiative", "Volunteering", "Recycling projects and low-waste student events."],
      ["Student Music Sessions", "Arts", "Acoustic jams and introductory music workshops."],
      ["Neighbourhood Food Explorers", "Culture", "Affordable shared food tours around Cairo."],
      ["Weekend Hiking Group", "Sports", "Beginner-friendly hikes with planned routes."],
      ["Community Tutoring Project", "Volunteering", "Peer-led study help and school outreach."],
      ["Campus Robotics Circle", "Technology", "Small-group robot builds and demonstrations."],
      ["Museum Discovery Club", "Culture", "Accessible student museum visits and discussions."],
      ["Wellness and Yoga Society", "Sports", "Low-cost movement and wellness sessions."],
    ] as const).map(([name, type, description], index) => ({
      email: `organizer${String(index + 3).padStart(2, "0")}@irlg.test`,
      fullName: `Demo Organizer ${index + 3}`,
      name, type, description,
    })),
  ];
  const organizations: { user: User; organization: Organization }[] = [];
  for (const spec of organizerSpecs) {
    const organizerUser = await ensureAccount({
      email: spec.email,
      fullName: spec.fullName,
      role: "organizer",
      passwordHash,
      gender: "female",
      contact: `+2010000${String(2000 + organizations.length + 1).slice(-4)}`,
      emailVerified: true,
    });
    const organization = await findOrCreate(
      () =>
        prisma.organization.findUnique({
          where: { organizerId: organizerUser.userId },
        }),
      () =>
        prisma.organization.create({
          data: {
            organizerId: organizerUser.userId,
            organizationName: demoLabel(spec.name),
            organizationType: spec.type,
            description: spec.description,
            contactEmail: organizerUser.email,
            contactPhone: "+20223456789",
          },
        }),
    );
    organizations.push({ user: organizerUser, organization });
  }

  // --- Moderators -------------------------------------------------------
  const approvedModerator = await ensureAccount({
    email: "moderator01@irlg.test",
    fullName: "Heba Salem",
    role: "moderator",
    passwordHash,
    gender: "female",
    contact: "+201000000003",
    emailVerified: true,
    moderator: {
      approvalStatus: "approved",
      createdByAdminId: adminUserId,
      decidedByAdminId: adminUserId,
      decidedAt: at(-20),
      decisionReason: "Approved after interview.",
    },
  });
  await ensureAccount({
    email: "moderator02@irlg.test",
    fullName: "Mona Adel",
    role: "moderator",
    passwordHash,
    gender: "female",
    contact: "+201000000004",
    emailVerified: true,
    moderator: { approvalStatus: "pending" },
  });
  await ensureAccount({
    email: "moderator03@irlg.test",
    fullName: "Omar Sabry",
    role: "moderator",
    passwordHash,
    gender: "male",
    contact: "+201000000005",
    emailVerified: true,
    moderator: { approvalStatus: "pending" },
  });
  // A fresh approved moderator for browser demos; existing moderators keep
  // their own passwords and approval history on repeated seed runs.
  await ensureAccount({
    email: "demo.moderator@irlg.test",
    fullName: "IRL Demo Moderator",
    role: "moderator",
    passwordHash,
    gender: "female",
    contact: "+201000009903",
    emailVerified: true,
    moderator: {
      approvalStatus: "approved",
      createdByAdminId: adminUserId,
      decidedByAdminId: adminUserId,
      decidedAt: at(-20),
      decisionReason: "Approved for isolated demo moderation.",
    },
  });

  // --- Outings ----------------------------------------------------------
  const outings: Outing[] = [];
  for (let i = 0; i < outingTitles.length; i += 1) {
    const title = demoLabel(outingTitles[i]);
    const host = i === outingTitles.length - 1 ? demoStudent : students[i % students.length];
    const venue = venues[i % venues.length];
    const interest = interests[i % interests.length];
    const startAt = at(i < 16 ? i - 20 : i - 12);
    const outing = await findOrCreate(
      () => prisma.outing.findFirst({ where: { title } }),
      () =>
        prisma.outing.create({
          data: {
            hostStudentId: host.userId,
            venueId: venue.venueId,
            interestId: interest.interestId,
            title,
            description: `${title} organised for ${interest.interestName.toLowerCase()} fans.`,
            startAt,
            endAt: new Date(startAt.getTime() + 3 * 60 * 60 * 1000),
            budgetPerPerson: 50 + i * 10,
            capacity: 8 + (i % 12),
            audienceGender: "all",
            minAcademicYear: 1,
            maxAcademicYear: 4,
            status: i < 16 ? "completed" : "open",
            createdAt: at(-30),
          },
        }),
    );
    outings.push(outing);
  }

  // --- Participation, saves, reviews, memories --------------------------
  for (let i = 0; i < outings.length; i += 1) {
    const outing = outings[i];
    const isPast = i < 16;
    for (let k = 1; k <= 5; k += 1) {
      const student = students[(i + k * 2) % students.length];
      if (student.userId === outing.hostStudentId) continue;
      await prisma.participation.upsert({
        where: {
          studentId_outingId: {
            studentId: student.userId,
            outingId: outing.outingId,
          },
        },
        update: {},
        create: {
          studentId: student.userId,
          outingId: outing.outingId,
          requestedAt: new Date(outing.startAt.getTime() - 2 * day),
          joinStatus: k <= 4 ? "accepted" : isPast ? "rejected" : "pending",
          attendanceStatus: isPast && k <= 4
            ? k === 4
              ? "no_show"
              : "attended"
            : "not_recorded",
          studentContactConsent: k % 2 === 0,
          hostContactConsent: k <= 2,
        },
      });
      if (isPast && k <= 3) {
        await prisma.review.upsert({
          where: {
            studentId_outingId: {
              studentId: student.userId,
              outingId: outing.outingId,
            },
          },
          update: {},
          create: {
            studentId: student.userId,
            outingId: outing.outingId,
            rating: 3 + (k % 3),
            comment: `Good ${outing.title.toLowerCase()}, would join again.`,
            createdAt: new Date(outing.endAt.getTime() + 60 * 60 * 1000),
          },
        });
      }
    }

    {
      const saver = students[(i + 7) % students.length];
      await prisma.savedOuting.upsert({
        where: {
          studentId_outingId: {
            studentId: saver.userId,
            outingId: outing.outingId,
          },
        },
        update: {},
        create: {
          studentId: saver.userId,
          outingId: outing.outingId,
          savedAt: new Date(outing.startAt.getTime() - 3 * day),
          reminderEnabled: !isPast && i % 2 === 0,
        },
      });
    }

    if (isPast) {
      // Host and accepted/attended k=1 participant can both post Memories.
      const authors = [
        students.find((student) => student.userId === outing.hostStudentId)!,
        students[(i + 2) % students.length],
      ];
      for (const [position, author] of authors.entries()) {
        const memory = await findOrCreate(
          () => prisma.memory.findFirst({
            where: { studentId: author.userId, outingId: outing.outingId },
          }),
          () => prisma.memory.create({
            data: {
              studentId: author.userId,
              outingId: outing.outingId,
              note: position === 0
                ? `Hosting ${outing.title.toLowerCase()} brought our group together.`
                : `My favourite moment from ${outing.title.toLowerCase()}.`,
              createdAt: new Date(outing.endAt.getTime() + 2 * 60 * 60 * 1000),
            },
          }),
        );
        const commenter = students[(i + 9) % students.length];
        await findOrCreate(
          () => prisma.memoryComment.findFirst({
            where: { memoryId: memory.memoryId, studentId: commenter.userId },
          }),
          () => prisma.memoryComment.create({
            data: {
              memoryId: memory.memoryId,
              studentId: commenter.userId,
              content: "Thanks for sharing this memory!",
              createdAt: new Date(outing.endAt.getTime() + 3 * 60 * 60 * 1000),
            },
          }),
        );
        await prisma.memoryReaction.upsert({
          where: { studentId_memoryId: { studentId: commenter.userId, memoryId: memory.memoryId } },
          update: {},
          create: { studentId: commenter.userId, memoryId: memory.memoryId },
        });
      }
    }
  }

  // Two different completed interests plus a review and Memory make the
  // dedicated account's F12 progress demonstrable without inventing rewards.
  for (const outing of [outings[2], outings[4]]) {
    await prisma.participation.upsert({
      where: { studentId_outingId: { studentId: demoStudent.userId, outingId: outing.outingId } },
      update: {},
      create: {
        studentId: demoStudent.userId, outingId: outing.outingId,
        requestedAt: at(-20), joinStatus: "accepted", attendanceStatus: "attended",
      },
    });
    await prisma.review.upsert({
      where: { studentId_outingId: { studentId: demoStudent.userId, outingId: outing.outingId } },
      update: {},
      create: {
        studentId: demoStudent.userId, outingId: outing.outingId,
        rating: 5, comment: `Enjoyed ${outing.title.toLowerCase()} and meeting new people.`,
        createdAt: at(-8),
      },
    });
  }
  // The dedicated login has upcoming plans, saves and both joined/offered rides.
  for (const outing of outings.slice(16)) {
    if (outing.hostStudentId !== demoStudent.userId) {
      await prisma.participation.upsert({
        where: { studentId_outingId: { studentId: demoStudent.userId, outingId: outing.outingId } },
        update: {},
        create: { studentId: demoStudent.userId, outingId: outing.outingId,
          requestedAt: referenceNow, joinStatus: "accepted", attendanceStatus: "not_recorded" },
      });
    }
    await prisma.savedOuting.upsert({
      where: { studentId_outingId: { studentId: demoStudent.userId, outingId: outing.outingId } },
      update: {},
      create: { studentId: demoStudent.userId, outingId: outing.outingId, reminderEnabled: false },
    });
  }
  await findOrCreate(
    () => prisma.memory.findFirst({
      where: { studentId: demoStudent.userId, outingId: outings[2].outingId },
    }),
    () => prisma.memory.create({
      data: {
        studentId: demoStudent.userId, outingId: outings[2].outingId,
        note: "A fun day exploring something new with the group.",
        createdAt: at(-7),
      },
    }),
  );

  // --- Carpool ----------------------------------------------------------
  for (let i = 0; i < outings.length; i += 1) {
    const outing = outings[i];
    const departureArea = venues[i % venues.length].generalArea ?? "Cairo";
    const ride = await findOrCreate(
      () =>
        prisma.carpoolRide.findFirst({
          where: { outingId: outing.outingId, driverStudentId: outing.hostStudentId },
        }),
      () =>
        prisma.carpoolRide.create({
          data: {
            driverStudentId: outing.hostStudentId,
            outingId: outing.outingId,
            departureAt: new Date(outing.startAt.getTime() - 45 * 60 * 1000),
            departureArea,
            seatCapacity: 3,
            rideStatus: outing.status === "completed" ? "closed" : "open",
          },
        }),
    );
    const members = await prisma.participation.findMany({
      where: { outingId: outing.outingId, joinStatus: "accepted", studentId: { not: outing.hostStudentId } },
      orderBy: { studentId: "asc" }, take: 2,
    });
    for (const [k, passenger] of members.entries()) {
      await prisma.carpoolRequest.upsert({
        where: {
          studentId_rideId: {
            studentId: passenger.studentId,
            rideId: ride.rideId,
          },
        },
        update: {},
        create: {
          studentId: passenger.studentId,
          rideId: ride.rideId,
          requestedAt: new Date(outing.startAt.getTime() - day),
          requestStatus: k === 0 ? "accepted" : outing.status === "completed" ? "rejected" : "pending",
        },
      });
    }
    if (i >= 16 && outing.hostStudentId !== demoStudent.userId && !members.some((m) => m.studentId === demoStudent.userId)) {
      await prisma.carpoolRequest.upsert({
        where: { studentId_rideId: { studentId: demoStudent.userId, rideId: ride.rideId } },
        update: {},
        create: { studentId: demoStudent.userId, rideId: ride.rideId,
          requestStatus: i % 2 === 0 ? "accepted" : "pending" },
      });
    }
  }

  // --- Announcements ----------------------------------------------------
  for (let i = 0; i < 20; i += 1) {
    const { user: organizerUser, organization } =
      organizations[i % organizations.length];
    const category = ["technology", "arts", "volunteering", "sports"][i % 4];
    const title = demoLabel(`Announcement ${i + 1}: ${category} ${["meetup", "workshop", "challenge", "showcase"][Math.floor(i / 4) % 4]}`);
    const announcement = await findOrCreate(
      () => prisma.announcement.findFirst({ where: { title } }),
      () =>
        prisma.announcement.create({
          data: {
            organizationId: organization.organizationId,
            createdByOrganizerId: organizerUser.userId,
            title,
            description: `Details for ${title.toLowerCase()}.`,
            category,
            locationOrLink: "https://example.test/announcements",
            publishStartAt: at(-5),
            publishEndAt: at(25),
            lifecycleState: "published",
            createdAt: at(-6),
          },
        }),
    );
    // Different save counts make the hottest sidebar meaningful.
    for (const saver of [demoStudent, ...students.slice(0, i % 7)]) {
      await prisma.savedAnnouncement.upsert({
        where: { studentId_announcementId: { studentId: saver.userId, announcementId: announcement.announcementId } },
        update: {}, create: { studentId: saver.userId, announcementId: announcement.announcementId },
      });
    }
  }

  // --- Reports and sanctions -------------------------------------------
  type ReportSpec = {
    reason: string;
    severity: string;
    targetUserId?: number;
    targetOutingId?: number;
    targetAnnouncementTitle?: string;
    decisionType?: string;
    decisionReason?: string;
  };
  const reportSpecs: ReportSpec[] = [
    {
      reason: "Inappropriate comment on an outing",
      severity: "medium",
      targetUserId: students[4].userId,
      decisionType: "resolved",
      decisionReason: "Reviewed the account concern and resolved the report.",
    },
    { reason: "Spam announcement", severity: "low" },
    {
      reason: "Unsafe behaviour at a meetup",
      severity: "high",
      targetOutingId: outings[2].outingId,
      decisionType: "resolved",
      decisionReason: "Reviewed the host and recorded a temporary suspension.",
    },
    ...Array.from({ length: 17 }, (_, index): ReportSpec => {
      const targetOuting = outings[(index + 1) % 16];
      const topic = ["safety information", "accessibility details", "respectful conduct"][index % 3];
      return index % 3 === 0
        ? {
            reason: `Outing ${index + 1}: please check ${topic} before the next meetup`,
            severity: index % 2 === 0 ? "medium" : "low",
            targetOutingId: targetOuting.outingId,
            ...(index % 2 === 0 ? {
              decisionType: "dismissed",
              decisionReason: "Details reviewed and no breach found.",
            } : {}),
          }
        : {
            reason: `Announcement ${index + 2}: please clarify ${topic} for students`,
            severity: "low",
            targetAnnouncementTitle: `Announcement ${index + 2}: ${
              ["technology", "arts", "volunteering", "sports"][(index + 1) % 4]
            } ${["meetup", "workshop", "challenge", "showcase"][Math.floor((index + 1) / 4) % 4]}`,
          };
    }),
  ];

  for (const spec of reportSpecs) {
    const targetAnnouncement = await prisma.announcement.findFirst({
      where: { title: demoLabel(spec.targetAnnouncementTitle ?? "Announcement 1: technology meetup") },
    });
    const report = await findOrCreate(
      () => prisma.report.findFirst({ where: { reason: demoLabel(spec.reason) } }),
      () =>
        prisma.report.create({
          data: {
            submittedByStudentId: students[0].userId,
            targetUserId: spec.targetUserId ?? null,
            targetOutingId: spec.targetOutingId ?? null,
            targetAnnouncementId:
              spec.targetUserId || spec.targetOutingId
                ? null
                : (targetAnnouncement?.announcementId ?? null),
            submittedAt: at(-7),
            severity: spec.severity,
            reason: demoLabel(spec.reason),
            decidedByModeratorId: spec.decisionType
              ? approvedModerator.userId
              : null,
            decisionType: spec.decisionType ?? null,
            decisionReason: spec.decisionReason ?? null,
            decidedAt: spec.decisionType ? at(-5) : null,
          },
        }),
    );

    if (spec.reason === "Unsafe behaviour at a meetup") {
      await findOrCreate(
        () =>
          prisma.accountSanction.findFirst({
            where: { reason: demoLabel("Temporary suspension for unsafe behaviour") },
          }),
        () =>
          prisma.accountSanction.create({
            data: {
              receivedByUserId: students[2].userId,
              issuedByUserId: approvedModerator.userId,
              reportId: report.reportId,
              sanctionType: "suspension",
              reason: demoLabel("Temporary suspension for unsafe behaviour"),
              issuedAt: at(-5),
              expiresAt: at(-1),
            },
          }),
      );
    }
  }

  // --- Badges, quests, completions -------------------------------------
  const badgeNames = [
    "First Step", "Weekend Regular", "Group Leader", "Thoughtful Reviewer",
    "Memory Keeper", "Curious Explorer", "Outing Companion", "Community Builder",
    "Helpful Critic", "Storyteller", "Good Neighbour", "New Horizons",
    "Adventure Seeker", "Gathering Guide", "Insightful Voice", "Shared Moments",
    "Friendly Presence", "Open Mind", "Trail Blazer", "Campus Legend",
  ];
  const badges: Badge[] = [];
  for (const badgeName of badgeNames) {
    badges.push(
      await findOrCreate(
        () => prisma.badge.findFirst({ where: { badgeName: demoLabel(badgeName) } }),
        () =>
          prisma.badge.create({
            data: {
              badgeName: demoLabel(badgeName),
              description: `${badgeName} badge`,
              createdByAdminId: adminUserId,
            },
          }),
      ),
    );
  }

  const questSpecs = [
    {
      questName: "First Adventure",
      questType: "outings_attended",
      targetValue: 1,
      rewardPoints: 30,
    },
    {
      questName: "Weekend Regular",
      questType: "outings_attended",
      targetValue: 3,
      rewardPoints: 75,
    },
    {
      questName: "Lead the Way",
      questType: "outings_hosted",
      targetValue: 1,
      rewardPoints: 70,
    },
    {
      questName: "Give Back",
      questType: "reviews_written",
      targetValue: 2,
      rewardPoints: 55,
    },
    {
      questName: "Share a Moment",
      questType: "memories_shared",
      targetValue: 1,
      rewardPoints: 50,
    },
    {
      questName: "Try Something New",
      questType: "interests_explored",
      targetValue: 2,
      rewardPoints: 90,
    },
    { questName: "Find Your Crew", questType: "outings_attended", targetValue: 2, rewardPoints: 45 },
    { questName: "Community Regular", questType: "outings_attended", targetValue: 4, rewardPoints: 95 },
    { questName: "Two Good Reviews", questType: "reviews_written", targetValue: 3, rewardPoints: 70 },
    { questName: "Remember Together", questType: "memories_shared", targetValue: 2, rewardPoints: 70 },
    { questName: "Two Conversations", questType: "comments_written", targetValue: 2, rewardPoints: 35 },
    { questName: "Beyond the Familiar", questType: "interests_explored", targetValue: 3, rewardPoints: 110 },
    { questName: "Adventure Seeker", questType: "outings_attended", targetValue: 5, rewardPoints: 120 },
    { questName: "Host Again", questType: "outings_hosted", targetValue: 2, rewardPoints: 120 },
    { questName: "Trusted Reviewer", questType: "reviews_written", targetValue: 4, rewardPoints: 100 },
    { questName: "Share Three Moments", questType: "memories_shared", targetValue: 3, rewardPoints: 100 },
    { questName: "Conversation Starter", questType: "comments_written", targetValue: 3, rewardPoints: 55 },
    { questName: "Explore Four Interests", questType: "interests_explored", targetValue: 4, rewardPoints: 140 },
    { questName: "Lead Three Outings", questType: "outings_hosted", targetValue: 3, rewardPoints: 150 },
    { questName: "Campus Legend", questType: "outings_attended", targetValue: 8, rewardPoints: 180 },
  ];
  const quests: Quest[] = [];
  for (let i = 0; i < questSpecs.length; i += 1) {
    const spec = questSpecs[i];
    quests.push(
      await findOrCreate(
        () => prisma.quest.findFirst({ where: { questName: demoLabel(spec.questName) } }),
        () =>
          prisma.quest.create({
            data: {
              createdByAdminId: adminUserId,
              badgeId: badges[i].badgeId,
              questName: demoLabel(spec.questName),
              description: spec.questName,
              questType: spec.questType,
              targetValue: spec.targetValue,
              rewardPoints: spec.rewardPoints,
              startAt: at(-30),
              endAt: at(30),
              isEnabled: true,
            },
          }),
      ),
    );
  }

  // Seeded completions must obey the exact same progress and one-time award
  // rules as API calls; never fabricate a win for an ineligible student. A
  // small sample yields a visible leaderboard without making 480
  // remote procedure calls (most of which would reject incomplete quests).
  const existingAwards = await prisma.questCompletion.findMany({
    where: { questId: { in: quests.map((quest) => quest.questId) } },
    select: { studentId: true, questId: true },
  });
  const completedKeys = new Set(existingAwards.map((row) => `${row.studentId}:${row.questId}`));
  for (const quest of quests) {
    const candidates = [...students.slice(0, 8), demoStudent];
    for (const student of candidates) {
      if (completedKeys.has(`${student.userId}:${quest.questId}`)) continue;
      try {
        await prisma.$queryRaw`
          CALL "irl_complete_quest"(
            ${student.userId}::integer,
            ${quest.questId}::integer,
            NULL::timestamptz,
            NULL::integer,
            NULL::integer
          )
        `;
        completedKeys.add(`${student.userId}:${quest.questId}`);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (message.includes("QUEST_PROGRESS_INCOMPLETE") ||
            message.includes("QUEST_ALREADY_COMPLETED") ||
            message.includes("QUEST_INACTIVE") ||
            // A previous isolated test may have deactivated a demo account.
            // Never reactivate it or fabricate an award merely for seeding.
            message.includes("STUDENT_NOT_ELIGIBLE")) continue;
        throw error;
      }
    }
  }

  // --- Blocks -----------------------------------------------------------
  for (let i = 0; i < 3; i += 1) {
    const blocker = students[i * 2];
    const blocked = students[i * 2 + 1];
    await prisma.userBlock.upsert({
      where: {
        blockingUserId_blockedUserId: {
          blockingUserId: blocker.userId,
          blockedUserId: blocked.userId,
        },
      },
      update: {},
      create: {
        blockingUserId: blocker.userId,
        blockedUserId: blocked.userId,
        blockedAt: at(-3),
      },
    });
  }

  return {
    students,
    outings,
    interests,
    venues,
    organizations,
    badges,
    quests,
  };
}

async function main() {
  console.log(`Seeding in ${mode} mode.`);

  const admin = await ensureAdministrator();

  if (mode === "bootstrap") {
    const { interests, venues } = await ensureReferenceData(admin?.userId);
    console.log(
      `Bootstrap complete: ${interests.length} interests, ${venues.length} venues, administrator ${admin ? "present" : "skipped"}.`,
    );
    return;
  }

  if (!admin) throw new Error("Demo mode requires an administrator");
  const demo = await seedDemo(admin.userId);

  const counts = {
    users: await prisma.user.count(),
    students: await prisma.student.count(),
    organizers: await prisma.organizer.count(),
    moderators: await prisma.moderator.count(),
    interests: await prisma.interest.count(),
    venues: await prisma.venue.count(),
    outings: await prisma.outing.count(),
    participations: await prisma.participation.count(),
    savedOutings: await prisma.savedOuting.count(),
    carpoolRides: await prisma.carpoolRide.count(),
    carpoolRequests: await prisma.carpoolRequest.count(),
    reviews: await prisma.review.count(),
    memories: await prisma.memory.count(),
    announcements: await prisma.announcement.count(),
    reports: await prisma.report.count(),
    quests: await prisma.quest.count(),
  };

  console.log("Demo seed complete:", counts);
  console.log(
    "Demo credentials were supplied privately; no password is printed.",
  );
  console.log(
    `Students: ${demo.students.length}, outings: ${demo.outings.length}`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
