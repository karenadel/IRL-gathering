/*
  Warnings:

  - Made the column `contact` on table `User` required. This step will fail if there are existing NULL values in that column.
  - Made the column `gender` on table `User` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE "Outing" ALTER COLUMN "budgetPerPerson" DROP NOT NULL;

-- AlterTable
ALTER TABLE "User" ALTER COLUMN "contact" SET NOT NULL,
ALTER COLUMN "gender" SET NOT NULL;
