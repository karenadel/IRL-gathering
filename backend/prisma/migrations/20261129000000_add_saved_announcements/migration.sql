-- CreateTable
CREATE TABLE "SavedAnnouncement" (
    "studentId" INTEGER NOT NULL,
    "announcementId" INTEGER NOT NULL,
    "savedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SavedAnnouncement_pkey" PRIMARY KEY ("studentId", "announcementId")
);

-- CreateIndex
CREATE INDEX "SavedAnnouncement_announcementId_idx" ON "SavedAnnouncement"("announcementId");

-- AddForeignKey
ALTER TABLE "SavedAnnouncement"
ADD CONSTRAINT "SavedAnnouncement_studentId_fkey"
FOREIGN KEY ("studentId") REFERENCES "Student"("userId")
ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SavedAnnouncement"
ADD CONSTRAINT "SavedAnnouncement_announcementId_fkey"
FOREIGN KEY ("announcementId") REFERENCES "Announcement"("announcementId")
ON DELETE RESTRICT ON UPDATE CASCADE;
