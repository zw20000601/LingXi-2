-- CreateTable
CREATE TABLE "RetentionPolicy" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT 'default',
    "successOutputRetentionDays" INTEGER NOT NULL DEFAULT 30,
    "failedOutputRetentionDays" INTEGER NOT NULL DEFAULT 7,
    "tmpRetentionHours" INTEGER NOT NULL DEFAULT 24,
    "staleProcessingHours" INTEGER NOT NULL DEFAULT 24,
    "maxDryRunLimit" INTEGER NOT NULL DEFAULT 200,
    "maxExportLimit" INTEGER NOT NULL DEFAULT 1000,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "updatedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RetentionPolicy_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RetentionPolicy_name_key" ON "RetentionPolicy"("name");
