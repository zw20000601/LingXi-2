-- AlterTable
ALTER TABLE "UsageRecord" ADD COLUMN     "taskId" TEXT;

-- CreateIndex
CREATE INDEX "UsageRecord_taskId_idx" ON "UsageRecord"("taskId");

-- AddForeignKey
ALTER TABLE "UsageRecord" ADD CONSTRAINT "UsageRecord_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "ToolTask"("id") ON DELETE SET NULL ON UPDATE CASCADE;
