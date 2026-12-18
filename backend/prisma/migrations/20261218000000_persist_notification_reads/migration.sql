CREATE TABLE "NotificationRead" (
  "userId" INTEGER NOT NULL,
  "notificationId" VARCHAR(255) NOT NULL,
  "readAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "NotificationRead_pkey" PRIMARY KEY ("userId", "notificationId"),
  CONSTRAINT "NotificationRead_userId_fkey" FOREIGN KEY ("userId")
    REFERENCES "User"("userId") ON DELETE CASCADE ON UPDATE CASCADE
);
