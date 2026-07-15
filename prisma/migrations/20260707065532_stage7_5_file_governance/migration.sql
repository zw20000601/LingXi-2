-- CreateEnum
CREATE TYPE "ToolTaskFileStatus" AS ENUM ('ACTIVE', 'REVIEW_REQUESTED', 'DELETED');

-- AlterTable
ALTER TABLE "ToolTaskFile" ADD COLUMN     "deleteConfirmedAt" TIMESTAMP(3),
ADD COLUMN     "deleteReason" TEXT,
ADD COLUMN     "deletedAt" TIMESTAMP(3),
ADD COLUMN     "deletedByUserId" TEXT,
ADD COLUMN     "governanceStatus" "ToolTaskFileStatus" NOT NULL DEFAULT 'ACTIVE',
ADD COLUMN     "reviewReason" TEXT,
ADD COLUMN     "reviewedAt" TIMESTAMP(3),
ADD COLUMN     "reviewedByUserId" TEXT;

-- CreateIndex
CREATE INDEX "ToolTaskFile_governanceStatus_createdAt_idx" ON "ToolTaskFile"("governanceStatus", "createdAt");
