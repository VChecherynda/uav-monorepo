/*
  Warnings:

  - A unique constraint covering the columns `[keyHash]` on the table `Drone` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "Drone" ADD COLUMN     "keyHash" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Drone_keyHash_key" ON "Drone"("keyHash");
