import "dotenv/config";
import { randomBytes } from "node:crypto";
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
//   SEED_MODE=showcase   fictional, non-loginable sample data around an existing admin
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
if (mode !== "bootstrap" && mode !== "demo" && mode !== "showcase") {
  console.error(`SEED_MODE must be "bootstrap", "demo" or "showcase" (got "${mode}")`);
  process.exit(1);
}

// Showcase accounts have random, undisclosed passwords and unrouteable email
// addresses. They cannot be mistaken for real students or receive OTP mail.
if (mode === "showcase" && process.env.SEED_SHOWCASE_CONFIRM !== "seed-fictional-data") {
  throw new Error("Showcase seed requires SEED_SHOWCASE_CONFIRM=seed-fictional-data");
}
const demoPassword = mode === "showcase"
  ? randomBytes(32).toString("hex")
  : process.env.SEED_DEMO_PASSWORD;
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
const demoNamespace = mode === "showcase"
  ? process.env.SEED_SHOWCASE_NAMESPACE ?? "sample"
  : process.env.SEED_DEMO_NAMESPACE ?? "demo-v2";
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
  } else if (mode === "showcase") {
    // Never claim a real faculty mailbox or reuse the live administrator.
    input = {
      ...input,
      email: `${demoNamespace}.${input.email.split("@")[0]}@accounts.irlg.invalid`,
      contact: "0000000000",
    };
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
  "Tennis doubles morning",
  "Weekend hiking trip",
  "Street photography jam",
  "Catan tournament",
  "Hack night",
  "Jazz listening session",
  "Community tutoring session",
  "Koshary tasting tour",
  "Coptic Museum visit",
  "Five-a-side football",
  "Garden nature walk",
  "Film photography basics",
  "Quiz night",
  "Campus coding sprint",
] as const;

// Keep the public showcase coherent: each activity has a matching interest,
// plausible meeting venue and a concrete reason to join.
const showcaseOutingDetails = [
  ["Football", "Cairo Stadium Park", "A relaxed five-a-side game with teams mixed on arrival; all skill levels welcome."],
  ["Basketball", "Dokki Sports Centre", "Warm up together, then rotate through short pickup games."],
  ["Hiking", "Wadi Degla Protectorate", "Explore an easy marked trail with water breaks and a shared route briefing."],
  ["Photography", "Al Azhar Park", "Practice portraits and golden-hour framing in small groups."],
  ["Board Games", "Nasr City Board Game Cafe", "Learn a new tabletop game, then join a friendly team round."],
  ["Coding", "New Cairo Makerspace", "Build a tiny TypeScript project with peers and take home the source."],
  ["Music", "Rawabet Townhouse", "Bring an instrument or simply listen to short student performances."],
  ["Volunteering", "Maadi Corniche", "Join a supervised riverside cleanup with supplies provided by the group."],
  ["Food Tours", "Downtown Culture Centre", "Compare affordable local snacks on a short walk with a clear budget."],
  ["Museums", "Downtown Culture Centre", "Meet for a guided heritage route and discuss favorite exhibits afterward."],
  ["Tennis", "Dokki Sports Centre", "Start with simple doubles drills and rotate partners for casual sets."],
  ["Hiking", "Wadi Degla Protectorate", "Take a beginner-friendly weekend trail with planned rest stops."],
  ["Photography", "Zamalek Art Gallery", "Try street composition prompts and share three favorite frames."],
  ["Board Games", "Nasr City Board Game Cafe", "Play a friendly Catan bracket with a rules refresher first."],
  ["Coding", "New Cairo Makerspace", "Pair up on small open-source issues and review each other's work."],
  ["Music", "Downtown Culture Centre", "Listen to jazz together and learn the stories behind a few recordings."],
  ["Volunteering", "Cairo University Library", "Help younger students with a structured peer-learning session."],
  ["Food Tours", "Downtown Culture Centre", "Taste several koshary styles and vote on favorite toppings."],
  ["Museums", "Downtown Culture Centre", "Meet for a museum visit and a short conversation about the collection."],
  ["Football", "Cairo Stadium Park", "Join a casual five-a-side match with balanced teams and breaks."],
  ["Hiking", "Orman Botanical Garden", "Try gentle stretching and yoga outdoors at a beginner pace."],
  ["Photography", "Zamalek Art Gallery", "Learn film-camera basics and practice composing a photo story."],
  ["Debating", "Heliopolis Community Hall", "Form teams for a light quiz covering campus life and Cairo culture."],
  ["Coding", "New Cairo Makerspace", "Build a small app together and finish with a peer demo."],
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
  if (mode === "showcase") {
    const owner = await prisma.administrator.findFirst({
      where: { isAbsolute: true, user: { accountState: "active", deletedAt: null } },
      include: { user: true },
    });
    if (!owner) throw new Error("Showcase seed needs an existing active absolute administrator");
    return owner.user;
  }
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
  if (mode === "demo") {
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
  }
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
    const details = mode === "showcase" ? showcaseOutingDetails[i] : null;
    const venue = details
      ? venues.find((item) => item.venueName === details[1])
      : venues[i % venues.length];
    const interest = details
      ? interests.find((item) => item.interestName === details[0])
      : interests[i % interests.length];
    if (!venue || !interest) throw new Error(`Missing catalog match for ${title}`);
    const startAt = at(i < 16 ? i - 20 : mode === "showcase" ? 7 + (i - 16) * 3 : i - 12);
    const outing = await findOrCreate(
      () => prisma.outing.findFirst({ where: { title } }),
      () =>
        prisma.outing.create({
          data: {
            hostStudentId: host.userId,
            venueId: venue.venueId,
            interestId: interest.interestId,
            title,
            description: details?.[2] ?? `${title} organised for ${interest.interestName.toLowerCase()} fans.`,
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
  const showcaseAnnouncements = [
    ["Build Your First Sensor", "Try a beginner Arduino build with a volunteer mentor."],
    ["Open Mic Signups", "Reserve a short performance slot or come cheer for student artists."],
    ["Nile Cleanup Volunteers", "Choose a morning shift and learn what supplies are provided."],
    ["Weekend Five-a-Side Teams", "Join a mixed-skill football team for a friendly weekend match."],
    ["Campus Code Review Circle", "Bring a small project and exchange practical feedback."],
    ["Photo Story Showcase", "Share a three-image story from your neighborhood."],
    ["Green Campus Repair Day", "Help repair reusable items and reduce campus waste."],
    ["Beginner Trail Walk", "Learn the route, safety basics and what to bring for a short hike."],
    ["Open Source Pairing Hour", "Pick a small issue and work alongside another contributor."],
    ["Acoustic Jam Invitation", "Bring a song idea or listen to informal student sets."],
    ["Community Tutoring Signup", "Volunteer for a guided peer-learning session."],
    ["Basketball Skills Clinic", "Practice passing and shooting before a friendly scrimmage."],
    ["Robotics Mini Challenge", "Build and test a simple robot behavior in teams."],
    ["Museum Sketch Afternoon", "Try quick observational sketches and share your favorite."],
    ["Low-Waste Picnic Planning", "Help plan an inclusive picnic with reusable supplies."],
    ["Cycling Route Briefing", "Review a beginner route and basic riding safety together."],
    ["TypeScript Study Sprint", "Work through a small coding challenge with peer help."],
    ["Student Music Listening Club", "Discover new artists and discuss one favorite track."],
    ["Neighborhood Food Drive", "Coordinate a short collection shift with the volunteer team."],
    ["Weekend Movement Meetup", "Join gentle group exercise at your own pace."],
  ] as const;
  const announcementTitles = Array.from({ length: 20 }, (_, index) =>
    mode === "showcase" ? showcaseAnnouncements[index][0]
      : `Announcement ${index + 1}: ${["technology", "arts", "volunteering", "sports"][index % 4]} ${["meetup", "workshop", "challenge", "showcase"][Math.floor(index / 4) % 4]}`);
  for (let i = 0; i < 20; i += 1) {
    const category = ["technology", "arts", "volunteering", "sports"][i % 4];
    const organizersForCategory = organizations.filter(({ organization }) =>
      organization.organizationType.toLowerCase() === category);
    const { user: organizerUser, organization } = mode === "showcase"
      ? organizersForCategory[Math.floor(i / 4) % organizersForCategory.length]
      : organizations[i % organizations.length];
    const title = demoLabel(announcementTitles[i]);
    const announcement = await findOrCreate(
      () => prisma.announcement.findFirst({ where: { title } }),
      () =>
        prisma.announcement.create({
          data: {
            organizationId: organization.organizationId,
            createdByOrganizerId: organizerUser.userId,
            title,
            description: mode === "showcase"
              ? showcaseAnnouncements[i][1]
              : `Details for ${title.toLowerCase()}.`,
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
            targetAnnouncementTitle: announcementTitles[(index + 1) % announcementTitles.length],
          };
    }),
  ];

  for (const spec of reportSpecs) {
    const targetAnnouncement = await prisma.announcement.findFirst({
      where: { title: demoLabel(spec.targetAnnouncementTitle ?? announcementTitles[0]) },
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
  const showcaseBadgeDescriptions = [
    "Your first completed adventure with the community.",
    "For returning to share more weekends with others.",
    "For welcoming others to an outing you hosted.",
    "For thoughtful feedback that helps the next group.",
    "For preserving a moment your group can revisit.",
    "For exploring more than one kind of activity.",
    "For showing up and joining the group.",
    "For building a steady habit of shared experiences.",
    "For reviews that help others choose confidently.",
    "For telling a story from your adventures.",
    "For encouraging someone else in the community.",
    "For trying an interest beyond your usual plans.",
    "For showing curiosity across several outings.",
    "For hosting again and making space for newcomers.",
    "For reliable, detailed activity reviews.",
    "For sharing several memorable moments.",
    "For starting meaningful conversations.",
    "For exploring a wider mix of interests.",
    "For leading multiple well-run outings.",
    "For a sustained record of participation.",
  ];
  const badges: Badge[] = [];
  for (const [index, badgeName] of badgeNames.entries()) {
    badges.push(
      await findOrCreate(
        () => prisma.badge.findFirst({ where: { badgeName: demoLabel(badgeName) } }),
        () =>
          prisma.badge.create({
            data: {
              badgeName: demoLabel(badgeName),
              description: mode === "showcase"
                ? showcaseBadgeDescriptions[index]
                : `${badgeName} badge`,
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
    { questName: "Three Good Reviews", questType: "reviews_written", targetValue: 3, rewardPoints: 70 },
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
  const questInstructions: Record<string, (target: number) => string> = {
    outings_attended: (target) => `Join ${target} outings and have your attendance marked “attended” after they are completed. Only outings that finish within this quest’s availability window count.`,
    outings_hosted: (target) => `Host ${target} outings that reach completed status within this quest’s availability window. Creating an outing alone does not count.`,
    reviews_written: (target) => `Write ${target} reviews of outings you attended. Submit them during this quest’s availability window.`,
    memories_shared: (target) => `Post Memories from ${target} different completed outings during this quest’s availability window. Extra posts from the same outing count once.`,
    comments_written: (target) => `Comment on ${target} different Memories during this quest’s availability window. Multiple comments on one Memory count once.`,
    interests_explored: (target) => `Attend completed outings from ${target} different interests. Your attendance must be marked “attended”, and each outing must finish within this quest’s availability window.`,
  };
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
              description: `${questInstructions[spec.questType](spec.targetValue)} Once your progress reaches ${spec.targetValue}, claim ${spec.rewardPoints} points and the ${badgeNames[i]} badge while the quest is active.`,
              questType: spec.questType,
              targetValue: spec.targetValue,
              rewardPoints: spec.rewardPoints,
              startAt: at(-30),
              endAt: at(mode === "showcase" ? 90 : 30),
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
  if (mode === "demo" && demoNamespace === "showcase-20261217" &&
    await prisma.outing.findFirst({
      where: { title: "Campus coding sprint",
        host: { user: { email: `${demoNamespace}.demo.student@eng-st.cu.edu.eg` } } },
      select: { outingId: true },
    })) {
    console.log("Curated presentation dataset already present. Skipping the original demo seed.");
    return;
  }
  // The editorial refresh removes the old [sample] lookup prefix.
  // Refuse to duplicate an existing showcase under its original names.
  if (mode === "showcase" && demoNamespace === "sample" && await prisma.outing.findFirst({
    where: {
      host: { user: { email: `${demoNamespace}.student01@accounts.irlg.invalid` } },
      title: demoLabel(outingTitles[0]),
    },
    select: { outingId: true },
  })) {
    console.log("Refreshed showcase already present. Skipping the original seed.");
    return;
  }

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

  console.log(`${mode === "showcase" ? "Showcase" : "Demo"} seed complete:`, counts);
  console.log(mode === "showcase"
    ? "Fictional account passwords were generated privately and are not recoverable."
    : "Demo credentials were supplied privately; no password is printed.");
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
