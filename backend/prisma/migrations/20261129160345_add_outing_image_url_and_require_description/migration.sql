/*
  Warnings:

  - Made the column `description` on table `Outing` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE "Outing" ADD COLUMN     "imageUrl" TEXT,
ALTER COLUMN "description" SET NOT NULL;
