-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "User" (
    "userId" SERIAL NOT NULL,
    "fullName" VARCHAR(150) NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "passwordHash" VARCHAR(255) NOT NULL,
    "contact" VARCHAR(40),
    "gender" VARCHAR(20),
    "role" VARCHAR(20) NOT NULL,
    "accountState" VARCHAR(20) NOT NULL DEFAULT 'active',
    "emailVerifiedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "Student" (
    "userId" INTEGER NOT NULL,
    "academicYear" INTEGER NOT NULL,
    "budgetPreference" DECIMAL(10,2),
    "onboardingCompletedAt" TIMESTAMPTZ(6),     // why??

    CONSTRAINT "Student_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "Organizer" (
    "userId" INTEGER NOT NULL,

    CONSTRAINT "Organizer_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "Moderator" (
    "userId" INTEGER NOT NULL,
    "createdByAdminId" INTEGER,    -- does it matter??
    "approvalStatus" VARCHAR(20) NOT NULL DEFAULT 'pending', -- I think we only need this, no need for requested at and decided at and decided by admin 
    "requestedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedAt" TIMESTAMPTZ(6),
    "decidedByAdminId" INTEGER,
    "decisionReason" TEXT,  -- for what??

    CONSTRAINT "Moderator_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "Administrator" (
    "userId" INTEGER NOT NULL,
    "createdByAdminId" INTEGER,

    CONSTRAINT "Administrator_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "Session" (
    "sessionId" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "tokenHash" CHAR(64) NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ(6) NOT NULL,
    "revokedAt" TIMESTAMPTZ(6),

    CONSTRAINT "Session_pkey" PRIMARY KEY ("sessionId")
);

-- CreateTable
CREATE TABLE "EmailVerification" (
    "userId" INTEGER NOT NULL,
    "challengeId" VARCHAR(64) NOT NULL,  --for what
    "email" VARCHAR(254) NOT NULL,
    "codeHash" CHAR(64) NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSentAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ(6) NOT NULL,
    "failedAttempts" INTEGER NOT NULL DEFAULT 0,   --extra unneccary logic?
    "consumedAt" TIMESTAMPTZ(6),

    CONSTRAINT "EmailVerification_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "PasswordReset" (
    "passwordResetId" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "tokenHash" CHAR(64) NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ(6) NOT NULL,
    "consumedAt" TIMESTAMPTZ(6),

    CONSTRAINT "PasswordReset_pkey" PRIMARY KEY ("passwordResetId")
);

-- CreateTable
CREATE TABLE "AuthRateLimit" (   --is it necessary??
    "authRateLimitId" SERIAL NOT NULL,
    "bucketKey" VARCHAR(200) NOT NULL,
    "attemptCount" INTEGER NOT NULL DEFAULT 0,
    "windowStartedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "AuthRateLimit_pkey" PRIMARY KEY ("authRateLimitId")
);

-- CreateTable
CREATE TABLE "Interest" (
    "interestId" SERIAL NOT NULL,
    "interestName" VARCHAR(100) NOT NULL,
    "interestCategory" VARCHAR(100),
    "isCustom" BOOLEAN NOT NULL DEFAULT false,
    "createdByStudentId" INTEGER,  -- doesn't matter
    "createdByAdminId" INTEGER,  -- doesn't matter too
    "managedByUserId" INTEGER,  -- what for

    CONSTRAINT "Interest_pkey" PRIMARY KEY ("interestId")
);

-- CreateTable
CREATE TABLE "StudentInterest" (
    "studentId" INTEGER NOT NULL,
    "interestId" INTEGER NOT NULL,
    "selectedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,  --doesn't matter ig

    CONSTRAINT "StudentInterest_pkey" PRIMARY KEY ("studentId","interestId")
);

-- CreateTable
CREATE TABLE "UserBlock" (
    "blockingUserId" INTEGER NOT NULL,
    "blockedUserId" INTEGER NOT NULL,
    "blockedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserBlock_pkey" PRIMARY KEY ("blockingUserId","blockedUserId")
);

-- CreateTable
CREATE TABLE "Venue" (
    "venueId" SERIAL NOT NULL,
    "venueName" VARCHAR(150) NOT NULL,
    "generalArea" VARCHAR(150),
    "address" TEXT NOT NULL,
    "locationLink" TEXT,
    "createdByStudentId" INTEGER,
    "createdByAdminId" INTEGER,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,  --why the fuck

    CONSTRAINT "Venue_pkey" PRIMARY KEY ("venueId")
);

-- CreateTable
CREATE TABLE "Outing" (
    "outingId" SERIAL NOT NULL,
    "hostStudentId" INTEGER NOT NULL,
    "venueId" INTEGER NOT NULL,
    "interestId" INTEGER NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "startAt" TIMESTAMPTZ(6) NOT NULL,
    "endAt" TIMESTAMPTZ(6) NOT NULL,
    "budgetPerPerson" DECIMAL(10,2),
    "capacity" INTEGER NOT NULL,
    "audienceGender" VARCHAR(20) NOT NULL DEFAULT 'all',
    "minAcademicYear" INTEGER,
    "maxAcademicYear" INTEGER,
    "status" VARCHAR(20) NOT NULL DEFAULT 'open',
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Outing_pkey" PRIMARY KEY ("outingId")
);

-- CreateTable
CREATE TABLE "Participation" (
    "studentId" INTEGER NOT NULL,
    "outingId" INTEGER NOT NULL,
    "requestedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "joinStatus" VARCHAR(20) NOT NULL DEFAULT 'pending',
    "attendanceStatus" VARCHAR(20) NOT NULL DEFAULT 'not_recorded',
    "studentContactConsent" BOOLEAN NOT NULL DEFAULT false,
    "hostContactConsent" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Participation_pkey" PRIMARY KEY ("studentId","outingId")
);

-- CreateTable
CREATE TABLE "SavedOuting" (
    "studentId" INTEGER NOT NULL,
    "outingId" INTEGER NOT NULL,
    "savedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reminderEnabled" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "SavedOuting_pkey" PRIMARY KEY ("studentId","outingId")
);

-- CreateTable
CREATE TABLE "Review" (
    "reviewId" SERIAL NOT NULL,
    "studentId" INTEGER NOT NULL,
    "outingId" INTEGER NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Review_pkey" PRIMARY KEY ("reviewId")
);

-- CreateTable
CREATE TABLE "CarpoolRide" (
    "rideId" SERIAL NOT NULL,
    "driverStudentId" INTEGER NOT NULL,
    "outingId" INTEGER NOT NULL,
    "departureAt" TIMESTAMPTZ(6) NOT NULL,
    "departureArea" VARCHAR(150) NOT NULL,
    "seatCapacity" INTEGER NOT NULL,
    "rideStatus" VARCHAR(20) NOT NULL DEFAULT 'open',

    CONSTRAINT "CarpoolRide_pkey" PRIMARY KEY ("rideId")
);

-- CreateTable
CREATE TABLE "CarpoolRequest" (
    "studentId" INTEGER NOT NULL,
    "rideId" INTEGER NOT NULL,
    "requestedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "requestStatus" VARCHAR(20) NOT NULL DEFAULT 'pending',

    CONSTRAINT "CarpoolRequest_pkey" PRIMARY KEY ("studentId","rideId")
);

-- CreateTable
CREATE TABLE "Organization" (
    "organizationId" SERIAL NOT NULL,
    "organizerId" INTEGER NOT NULL,
    "organizationName" VARCHAR(200) NOT NULL,
    "organizationType" VARCHAR(80) NOT NULL,
    "contactEmail" VARCHAR(254),
    "contactPhone" VARCHAR(40),
    "description" TEXT,
    "logoUrl" TEXT,

    CONSTRAINT "Organization_pkey" PRIMARY KEY ("organizationId")
);

-- CreateTable
CREATE TABLE "Announcement" (
    "announcementId" SERIAL NOT NULL,
    "organizationId" INTEGER NOT NULL,
    "createdByOrganizerId" INTEGER NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT NOT NULL,
    "category" VARCHAR(80) NOT NULL,
    "locationOrLink" TEXT,
    "registrationLink" TEXT,
    "offerDetails" TEXT,
    "promoCode" VARCHAR(100),
    "publishStartAt" TIMESTAMPTZ(6) NOT NULL,
    "publishEndAt" TIMESTAMPTZ(6) NOT NULL,
    "lifecycleState" VARCHAR(20) NOT NULL DEFAULT 'draft',
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedByUserId" INTEGER,
    "deletedAt" TIMESTAMPTZ(6),

    CONSTRAINT "Announcement_pkey" PRIMARY KEY ("announcementId")
);

-- CreateTable
CREATE TABLE "Report" (
    "reportId" SERIAL NOT NULL,
    "submittedByStudentId" INTEGER NOT NULL,
    "targetUserId" INTEGER,
    "targetOutingId" INTEGER,
    "targetAnnouncementId" INTEGER,
    "submittedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "severity" VARCHAR(20) NOT NULL,
    "reason" TEXT NOT NULL,
    "decidedByModeratorId" INTEGER,
    "decisionType" VARCHAR(30),
    "decisionReason" TEXT,
    "decidedAt" TIMESTAMPTZ(6),

    CONSTRAINT "Report_pkey" PRIMARY KEY ("reportId")
);

-- CreateTable
CREATE TABLE "AccountSanction" (
    "sanctionId" SERIAL NOT NULL,
    "receivedByUserId" INTEGER NOT NULL,
    "issuedByUserId" INTEGER NOT NULL,
    "revokedByUserId" INTEGER,
    "reportId" INTEGER,
    "sanctionType" VARCHAR(20) NOT NULL,
    "reason" TEXT NOT NULL,
    "issuedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ(6),
    "revokedAt" TIMESTAMPTZ(6),

    CONSTRAINT "AccountSanction_pkey" PRIMARY KEY ("sanctionId")
);

-- CreateTable
CREATE TABLE "Badge" (
    "badgeId" SERIAL NOT NULL,
    "badgeName" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "badgeImageUrl" TEXT,
    "createdByAdminId" INTEGER,

    CONSTRAINT "Badge_pkey" PRIMARY KEY ("badgeId")
);

-- CreateTable
CREATE TABLE "Quest" (
    "questId" SERIAL NOT NULL,
    "createdByAdminId" INTEGER NOT NULL,
    "badgeId" INTEGER,
    "questName" VARCHAR(150) NOT NULL,
    "description" TEXT,
    "questType" VARCHAR(60) NOT NULL,
    "targetValue" INTEGER NOT NULL,
    "rewardPoints" INTEGER NOT NULL,
    "startAt" TIMESTAMPTZ(6) NOT NULL,
    "endAt" TIMESTAMPTZ(6) NOT NULL,
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Quest_pkey" PRIMARY KEY ("questId")
);

-- CreateTable
CREATE TABLE "QuestCompletion" (
    "studentId" INTEGER NOT NULL,
    "questId" INTEGER NOT NULL,
    "completedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QuestCompletion_pkey" PRIMARY KEY ("studentId","questId")
);

-- CreateTable
CREATE TABLE "Memory" (
    "memoryId" SERIAL NOT NULL,
    "studentId" INTEGER NOT NULL,
    "outingId" INTEGER NOT NULL,
    "note" TEXT,
    "photoUrl" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Memory_pkey" PRIMARY KEY ("memoryId")
);

-- CreateTable
CREATE TABLE "MemoryComment" (
    "commentId" SERIAL NOT NULL,
    "studentId" INTEGER NOT NULL,
    "memoryId" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MemoryComment_pkey" PRIMARY KEY ("commentId")
);

-- CreateTable
CREATE TABLE "MemoryReaction" (
    "studentId" INTEGER NOT NULL,
    "memoryId" INTEGER NOT NULL,

    CONSTRAINT "MemoryReaction_pkey" PRIMARY KEY ("studentId","memoryId")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "Moderator_createdByAdminId_idx" ON "Moderator"("createdByAdminId");

-- CreateIndex
CREATE INDEX "Moderator_decidedByAdminId_idx" ON "Moderator"("decidedByAdminId");

-- CreateIndex
CREATE INDEX "Moderator_approvalStatus_idx" ON "Moderator"("approvalStatus");

-- CreateIndex
CREATE INDEX "Administrator_createdByAdminId_idx" ON "Administrator"("createdByAdminId");

-- CreateIndex
CREATE UNIQUE INDEX "Session_tokenHash_key" ON "Session"("tokenHash");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "EmailVerification_challengeId_key" ON "EmailVerification"("challengeId");

-- CreateIndex
CREATE INDEX "EmailVerification_expiresAt_idx" ON "EmailVerification"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "PasswordReset_tokenHash_key" ON "PasswordReset"("tokenHash");

-- CreateIndex
CREATE INDEX "PasswordReset_userId_idx" ON "PasswordReset"("userId");

-- CreateIndex
CREATE INDEX "PasswordReset_expiresAt_idx" ON "PasswordReset"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "AuthRateLimit_bucketKey_key" ON "AuthRateLimit"("bucketKey");

-- CreateIndex
CREATE INDEX "AuthRateLimit_expiresAt_idx" ON "AuthRateLimit"("expiresAt");

-- CreateIndex
CREATE INDEX "Interest_createdByStudentId_idx" ON "Interest"("createdByStudentId");

-- CreateIndex
CREATE INDEX "Interest_createdByAdminId_idx" ON "Interest"("createdByAdminId");

-- CreateIndex
CREATE INDEX "Interest_managedByUserId_idx" ON "Interest"("managedByUserId");

-- CreateIndex
CREATE INDEX "StudentInterest_interestId_idx" ON "StudentInterest"("interestId");

-- CreateIndex
CREATE INDEX "UserBlock_blockedUserId_idx" ON "UserBlock"("blockedUserId");

-- CreateIndex
CREATE INDEX "Venue_createdByStudentId_idx" ON "Venue"("createdByStudentId");

-- CreateIndex
CREATE INDEX "Venue_createdByAdminId_idx" ON "Venue"("createdByAdminId");

-- CreateIndex
CREATE INDEX "Outing_hostStudentId_idx" ON "Outing"("hostStudentId");

-- CreateIndex
CREATE INDEX "Outing_venueId_idx" ON "Outing"("venueId");

-- CreateIndex
CREATE INDEX "Outing_interestId_idx" ON "Outing"("interestId");

-- CreateIndex
CREATE INDEX "Participation_outingId_idx" ON "Participation"("outingId");

-- CreateIndex
CREATE INDEX "SavedOuting_outingId_idx" ON "SavedOuting"("outingId");

-- CreateIndex
CREATE INDEX "Review_studentId_idx" ON "Review"("studentId");

-- CreateIndex
CREATE INDEX "Review_outingId_idx" ON "Review"("outingId");

-- CreateIndex
CREATE UNIQUE INDEX "Review_studentId_outingId_key" ON "Review"("studentId", "outingId");

-- CreateIndex
CREATE INDEX "CarpoolRide_driverStudentId_idx" ON "CarpoolRide"("driverStudentId");

-- CreateIndex
CREATE INDEX "CarpoolRide_outingId_idx" ON "CarpoolRide"("outingId");

-- CreateIndex
CREATE INDEX "CarpoolRequest_rideId_idx" ON "CarpoolRequest"("rideId");

-- CreateIndex
CREATE UNIQUE INDEX "Organization_organizerId_key" ON "Organization"("organizerId");

-- CreateIndex
CREATE UNIQUE INDEX "Organization_organizationId_organizerId_key" ON "Organization"("organizationId", "organizerId");

-- CreateIndex
CREATE INDEX "Announcement_organizationId_idx" ON "Announcement"("organizationId");

-- CreateIndex
CREATE INDEX "Announcement_createdByOrganizerId_idx" ON "Announcement"("createdByOrganizerId");

-- CreateIndex
CREATE INDEX "Announcement_deletedByUserId_idx" ON "Announcement"("deletedByUserId");

-- CreateIndex
CREATE INDEX "Report_submittedByStudentId_idx" ON "Report"("submittedByStudentId");

-- CreateIndex
CREATE INDEX "Report_targetUserId_idx" ON "Report"("targetUserId");

-- CreateIndex
CREATE INDEX "Report_targetOutingId_idx" ON "Report"("targetOutingId");

-- CreateIndex
CREATE INDEX "Report_targetAnnouncementId_idx" ON "Report"("targetAnnouncementId");

-- CreateIndex
CREATE INDEX "Report_decidedByModeratorId_idx" ON "Report"("decidedByModeratorId");

-- CreateIndex
CREATE INDEX "AccountSanction_receivedByUserId_idx" ON "AccountSanction"("receivedByUserId");

-- CreateIndex
CREATE INDEX "AccountSanction_issuedByUserId_idx" ON "AccountSanction"("issuedByUserId");

-- CreateIndex
CREATE INDEX "AccountSanction_revokedByUserId_idx" ON "AccountSanction"("revokedByUserId");

-- CreateIndex
CREATE INDEX "AccountSanction_reportId_idx" ON "AccountSanction"("reportId");

-- CreateIndex
CREATE INDEX "Badge_createdByAdminId_idx" ON "Badge"("createdByAdminId");

-- CreateIndex
CREATE INDEX "Quest_createdByAdminId_idx" ON "Quest"("createdByAdminId");

-- CreateIndex
CREATE INDEX "Quest_badgeId_idx" ON "Quest"("badgeId");

-- CreateIndex
CREATE INDEX "QuestCompletion_questId_idx" ON "QuestCompletion"("questId");

-- CreateIndex
CREATE INDEX "Memory_studentId_idx" ON "Memory"("studentId");

-- CreateIndex
CREATE INDEX "Memory_outingId_idx" ON "Memory"("outingId");

-- CreateIndex
CREATE INDEX "MemoryComment_studentId_idx" ON "MemoryComment"("studentId");

-- CreateIndex
CREATE INDEX "MemoryComment_memoryId_idx" ON "MemoryComment"("memoryId");

-- CreateIndex
CREATE INDEX "MemoryReaction_memoryId_idx" ON "MemoryReaction"("memoryId");

-- AddForeignKey
ALTER TABLE "Student" ADD CONSTRAINT "Student_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Organizer" ADD CONSTRAINT "Organizer_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Moderator" ADD CONSTRAINT "Moderator_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Moderator" ADD CONSTRAINT "Moderator_createdByAdminId_fkey" FOREIGN KEY ("createdByAdminId") REFERENCES "Administrator"("userId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Moderator" ADD CONSTRAINT "Moderator_decidedByAdminId_fkey" FOREIGN KEY ("decidedByAdminId") REFERENCES "Administrator"("userId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Administrator" ADD CONSTRAINT "Administrator_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Administrator" ADD CONSTRAINT "Administrator_createdByAdminId_fkey" FOREIGN KEY ("createdByAdminId") REFERENCES "Administrator"("userId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("userId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailVerification" ADD CONSTRAINT "EmailVerification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("userId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PasswordReset" ADD CONSTRAINT "PasswordReset_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("userId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Interest" ADD CONSTRAINT "Interest_createdByStudentId_fkey" FOREIGN KEY ("createdByStudentId") REFERENCES "Student"("userId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Interest" ADD CONSTRAINT "Interest_createdByAdminId_fkey" FOREIGN KEY ("createdByAdminId") REFERENCES "Administrator"("userId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Interest" ADD CONSTRAINT "Interest_managedByUserId_fkey" FOREIGN KEY ("managedByUserId") REFERENCES "User"("userId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentInterest" ADD CONSTRAINT "StudentInterest_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentInterest" ADD CONSTRAINT "StudentInterest_interestId_fkey" FOREIGN KEY ("interestId") REFERENCES "Interest"("interestId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserBlock" ADD CONSTRAINT "UserBlock_blockingUserId_fkey" FOREIGN KEY ("blockingUserId") REFERENCES "User"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserBlock" ADD CONSTRAINT "UserBlock_blockedUserId_fkey" FOREIGN KEY ("blockedUserId") REFERENCES "User"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Venue" ADD CONSTRAINT "Venue_createdByStudentId_fkey" FOREIGN KEY ("createdByStudentId") REFERENCES "Student"("userId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Venue" ADD CONSTRAINT "Venue_createdByAdminId_fkey" FOREIGN KEY ("createdByAdminId") REFERENCES "Administrator"("userId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Outing" ADD CONSTRAINT "Outing_hostStudentId_fkey" FOREIGN KEY ("hostStudentId") REFERENCES "Student"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Outing" ADD CONSTRAINT "Outing_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("venueId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Outing" ADD CONSTRAINT "Outing_interestId_fkey" FOREIGN KEY ("interestId") REFERENCES "Interest"("interestId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Participation" ADD CONSTRAINT "Participation_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Participation" ADD CONSTRAINT "Participation_outingId_fkey" FOREIGN KEY ("outingId") REFERENCES "Outing"("outingId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SavedOuting" ADD CONSTRAINT "SavedOuting_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SavedOuting" ADD CONSTRAINT "SavedOuting_outingId_fkey" FOREIGN KEY ("outingId") REFERENCES "Outing"("outingId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_outingId_fkey" FOREIGN KEY ("outingId") REFERENCES "Outing"("outingId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CarpoolRide" ADD CONSTRAINT "CarpoolRide_driverStudentId_fkey" FOREIGN KEY ("driverStudentId") REFERENCES "Student"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CarpoolRide" ADD CONSTRAINT "CarpoolRide_outingId_fkey" FOREIGN KEY ("outingId") REFERENCES "Outing"("outingId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CarpoolRequest" ADD CONSTRAINT "CarpoolRequest_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CarpoolRequest" ADD CONSTRAINT "CarpoolRequest_rideId_fkey" FOREIGN KEY ("rideId") REFERENCES "CarpoolRide"("rideId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Organization" ADD CONSTRAINT "Organization_organizerId_fkey" FOREIGN KEY ("organizerId") REFERENCES "Organizer"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Announcement" ADD CONSTRAINT "Announcement_organizationId_createdByOrganizerId_fkey" FOREIGN KEY ("organizationId", "createdByOrganizerId") REFERENCES "Organization"("organizationId", "organizerId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Announcement" ADD CONSTRAINT "Announcement_createdByOrganizerId_fkey" FOREIGN KEY ("createdByOrganizerId") REFERENCES "Organizer"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Announcement" ADD CONSTRAINT "Announcement_deletedByUserId_fkey" FOREIGN KEY ("deletedByUserId") REFERENCES "User"("userId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_submittedByStudentId_fkey" FOREIGN KEY ("submittedByStudentId") REFERENCES "Student"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_targetUserId_fkey" FOREIGN KEY ("targetUserId") REFERENCES "User"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_targetOutingId_fkey" FOREIGN KEY ("targetOutingId") REFERENCES "Outing"("outingId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_targetAnnouncementId_fkey" FOREIGN KEY ("targetAnnouncementId") REFERENCES "Announcement"("announcementId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_decidedByModeratorId_fkey" FOREIGN KEY ("decidedByModeratorId") REFERENCES "Moderator"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AccountSanction" ADD CONSTRAINT "AccountSanction_receivedByUserId_fkey" FOREIGN KEY ("receivedByUserId") REFERENCES "User"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AccountSanction" ADD CONSTRAINT "AccountSanction_issuedByUserId_fkey" FOREIGN KEY ("issuedByUserId") REFERENCES "User"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AccountSanction" ADD CONSTRAINT "AccountSanction_revokedByUserId_fkey" FOREIGN KEY ("revokedByUserId") REFERENCES "User"("userId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AccountSanction" ADD CONSTRAINT "AccountSanction_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "Report"("reportId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Badge" ADD CONSTRAINT "Badge_createdByAdminId_fkey" FOREIGN KEY ("createdByAdminId") REFERENCES "Administrator"("userId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quest" ADD CONSTRAINT "Quest_createdByAdminId_fkey" FOREIGN KEY ("createdByAdminId") REFERENCES "Administrator"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quest" ADD CONSTRAINT "Quest_badgeId_fkey" FOREIGN KEY ("badgeId") REFERENCES "Badge"("badgeId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuestCompletion" ADD CONSTRAINT "QuestCompletion_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuestCompletion" ADD CONSTRAINT "QuestCompletion_questId_fkey" FOREIGN KEY ("questId") REFERENCES "Quest"("questId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Memory" ADD CONSTRAINT "Memory_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Memory" ADD CONSTRAINT "Memory_outingId_fkey" FOREIGN KEY ("outingId") REFERENCES "Outing"("outingId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemoryComment" ADD CONSTRAINT "MemoryComment_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemoryComment" ADD CONSTRAINT "MemoryComment_memoryId_fkey" FOREIGN KEY ("memoryId") REFERENCES "Memory"("memoryId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemoryReaction" ADD CONSTRAINT "MemoryReaction_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemoryReaction" ADD CONSTRAINT "MemoryReaction_memoryId_fkey" FOREIGN KEY ("memoryId") REFERENCES "Memory"("memoryId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ============================================================
-- F00 baseline invariants
-- Named constraints so negative tests can target them.
-- Column names keep Prisma's camelCase (schema uses no @map).
-- ============================================================

-- Accounts: canonical, non-empty email (paired with the unique index).
ALTER TABLE "User" ADD CONSTRAINT "User_email_canonical_check"
  CHECK (char_length(btrim("email")) > 0 AND "email" = lower(btrim("email")));

ALTER TABLE "User" ADD CONSTRAINT "User_role_check"
  CHECK ("role" IN ('student', 'organizer', 'moderator', 'administrator'));

ALTER TABLE "User" ADD CONSTRAINT "User_accountState_check"
  CHECK ("accountState" IN ('active', 'suspended', 'banned', 'deactivated'));

ALTER TABLE "Student" ADD CONSTRAINT "Student_academicYear_check"
  CHECK ("academicYear" BETWEEN 0 AND 7);

-- Moderator application state is separate from User.accountState.
ALTER TABLE "Moderator" ADD CONSTRAINT "Moderator_approvalStatus_check"
  CHECK ("approvalStatus" IN ('pending', 'approved', 'rejected'));

ALTER TABLE "Moderator" ADD CONSTRAINT "Moderator_decision_paired_check"
  CHECK (
    ("approvalStatus" = 'pending' AND "decidedAt" IS NULL AND "decidedByAdminId" IS NULL)
    OR ("approvalStatus" <> 'pending' AND "decidedAt" IS NOT NULL AND "decidedByAdminId" IS NOT NULL)
  );

-- Auth persistence.
ALTER TABLE "Session" ADD CONSTRAINT "Session_lifetime_check"
  CHECK ("expiresAt" > "createdAt");

ALTER TABLE "Session" ADD CONSTRAINT "Session_revocation_check"
  CHECK ("revokedAt" IS NULL OR "revokedAt" >= "createdAt");

ALTER TABLE "EmailVerification" ADD CONSTRAINT "EmailVerification_attempts_check"
  CHECK ("failedAttempts" >= 0);

ALTER TABLE "EmailVerification" ADD CONSTRAINT "EmailVerification_lifetime_check"
  CHECK ("expiresAt" > "createdAt");

ALTER TABLE "PasswordReset" ADD CONSTRAINT "PasswordReset_lifetime_check"
  CHECK ("expiresAt" > "createdAt");

ALTER TABLE "AuthRateLimit" ADD CONSTRAINT "AuthRateLimit_count_check"
  CHECK ("attemptCount" >= 0);

-- Blocks.
ALTER TABLE "UserBlock" ADD CONSTRAINT "UserBlock_no_self_block_check"
  CHECK ("blockingUserId" <> "blockedUserId");

-- Outings.
ALTER TABLE "Outing" ADD CONSTRAINT "Outing_capacity_check"
  CHECK ("capacity" > 0);

ALTER TABLE "Outing" ADD CONSTRAINT "Outing_budget_check"
  CHECK ("budgetPerPerson" >= 0);

ALTER TABLE "Outing" ADD CONSTRAINT "Outing_time_range_check"
  CHECK ("endAt" > "startAt");

ALTER TABLE "Outing" ADD CONSTRAINT "Outing_academic_year_range_check"
  CHECK (
    ("minAcademicYear" IS NULL OR "minAcademicYear" BETWEEN 0 AND 7)
    AND ("maxAcademicYear" IS NULL OR "maxAcademicYear" BETWEEN 0 AND 7)
    AND ("minAcademicYear" IS NULL OR "maxAcademicYear" IS NULL OR "minAcademicYear" <= "maxAcademicYear")
  );

-- Reviews.
ALTER TABLE "Review" ADD CONSTRAINT "Review_rating_check"
  CHECK ("rating" BETWEEN 1 AND 5);

-- Carpool.
ALTER TABLE "CarpoolRide" ADD CONSTRAINT "CarpoolRide_seat_capacity_check"
  CHECK ("seatCapacity" > 0);

-- Announcements.
ALTER TABLE "Announcement" ADD CONSTRAINT "Announcement_publish_range_check"
  CHECK ("publishEndAt" > "publishStartAt");

-- Reports: exactly one target, and a decision is all-or-nothing.
ALTER TABLE "Report" ADD CONSTRAINT "Report_single_target_check"
  CHECK (num_nonnulls("targetUserId", "targetOutingId", "targetAnnouncementId") = 1);

ALTER TABLE "Report" ADD CONSTRAINT "Report_decision_paired_check"
  CHECK (
    ("decisionType" IS NULL AND "decidedAt" IS NULL AND "decidedByModeratorId" IS NULL)
    OR ("decisionType" IS NOT NULL AND "decidedAt" IS NOT NULL AND "decidedByModeratorId" IS NOT NULL)
  );

-- Sanctions: revocation is all-or-nothing and ordered.
ALTER TABLE "AccountSanction" ADD CONSTRAINT "AccountSanction_ordering_check"
  CHECK (
    ("expiresAt" IS NULL OR "expiresAt" > "issuedAt")
    AND ("revokedAt" IS NULL OR "revokedAt" >= "issuedAt")
  );

ALTER TABLE "AccountSanction" ADD CONSTRAINT "AccountSanction_revocation_paired_check"
  CHECK (("revokedAt" IS NULL) = ("revokedByUserId" IS NULL));

-- Quests.
ALTER TABLE "Quest" ADD CONSTRAINT "Quest_target_check"
  CHECK ("targetValue" > 0);

ALTER TABLE "Quest" ADD CONSTRAINT "Quest_reward_check"
  CHECK ("rewardPoints" >= 0);

ALTER TABLE "Quest" ADD CONSTRAINT "Quest_time_range_check"
  CHECK ("endAt" > "startAt");

-- Memories.
ALTER TABLE "Memory" ADD CONSTRAINT "Memory_content_check"
  CHECK (nullif(btrim("note"), '') IS NOT NULL OR nullif(btrim("photoUrl"), '') IS NOT NULL);

ALTER TABLE "MemoryComment" ADD CONSTRAINT "MemoryComment_content_check"
  CHECK (nullif(btrim("content"), '') IS NOT NULL);

-- ------------------------------------------------------------
-- Role/subtype integrity: every User has exactly one matching
-- subtype row, checked at COMMIT so User + subtype can be written
-- in one transaction.
-- ------------------------------------------------------------

CREATE OR REPLACE FUNCTION "irl_check_user_subtype"() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  target_id integer;
  account_role text;
  subtype_count integer;
BEGIN
  IF TG_OP = 'DELETE' THEN
    target_id := OLD."userId";
  ELSE
    target_id := NEW."userId";
  END IF;

  SELECT "role" INTO account_role FROM "User" WHERE "userId" = target_id;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT
      (SELECT count(*) FROM "Student" WHERE "userId" = target_id)
    + (SELECT count(*) FROM "Organizer" WHERE "userId" = target_id)
    + (SELECT count(*) FROM "Moderator" WHERE "userId" = target_id)
    + (SELECT count(*) FROM "Administrator" WHERE "userId" = target_id)
    INTO subtype_count;

  IF subtype_count <> 1 THEN
    RAISE EXCEPTION 'user % must have exactly one role subtype row (found %)', target_id, subtype_count
      USING ERRCODE = '23514', CONSTRAINT = 'User_role_subtype_check';
  END IF;

  IF NOT (
    (account_role = 'student' AND EXISTS (SELECT 1 FROM "Student" WHERE "userId" = target_id))
    OR (account_role = 'organizer' AND EXISTS (SELECT 1 FROM "Organizer" WHERE "userId" = target_id))
    OR (account_role = 'moderator' AND EXISTS (SELECT 1 FROM "Moderator" WHERE "userId" = target_id))
    OR (account_role = 'administrator' AND EXISTS (SELECT 1 FROM "Administrator" WHERE "userId" = target_id))
  ) THEN
    RAISE EXCEPTION 'user % role % does not match its subtype row', target_id, account_role
      USING ERRCODE = '23514', CONSTRAINT = 'User_role_subtype_check';
  END IF;

  RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER "User_role_subtype_check_trigger"
  AFTER INSERT OR UPDATE ON "User"
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION "irl_check_user_subtype"();

CREATE CONSTRAINT TRIGGER "Student_role_subtype_check_trigger"
  AFTER INSERT OR UPDATE OR DELETE ON "Student"
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION "irl_check_user_subtype"();

CREATE CONSTRAINT TRIGGER "Organizer_role_subtype_check_trigger"
  AFTER INSERT OR UPDATE OR DELETE ON "Organizer"
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION "irl_check_user_subtype"();

CREATE CONSTRAINT TRIGGER "Moderator_role_subtype_check_trigger"
  AFTER INSERT OR UPDATE OR DELETE ON "Moderator"
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION "irl_check_user_subtype"();

CREATE CONSTRAINT TRIGGER "Administrator_role_subtype_check_trigger"
  AFTER INSERT OR UPDATE OR DELETE ON "Administrator"
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION "irl_check_user_subtype"();
