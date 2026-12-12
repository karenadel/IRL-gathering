-- Existing administrators remain regular until an owner explicitly designates one.
ALTER TABLE "Administrator" ADD COLUMN "isAbsolute" BOOLEAN NOT NULL DEFAULT false;

-- A normal unique Boolean would also limit regular admins to one; only index true.
CREATE UNIQUE INDEX "Administrator_one_absolute_idx"
ON "Administrator" ((true)) WHERE "isAbsolute" = true;
