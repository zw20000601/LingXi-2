-- AlterTable
ALTER TABLE "ToolTask" ADD COLUMN     "deletedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "ToolTask_userId_deletedAt_createdAt_idx" ON "ToolTask"("userId", "deletedAt", "createdAt");
