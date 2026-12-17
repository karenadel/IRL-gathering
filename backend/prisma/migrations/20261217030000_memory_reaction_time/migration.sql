-- Preserve unknown timestamps on historical reactions; timestamp new reactions.
ALTER TABLE "MemoryReaction" ADD COLUMN "createdAt" TIMESTAMPTZ(6);
ALTER TABLE "MemoryReaction" ALTER COLUMN "createdAt" SET DEFAULT CURRENT_TIMESTAMP;
