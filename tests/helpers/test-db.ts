import { PrismaClient, UserRole, UserStatus } from "@prisma/client";
import bcrypt from "bcryptjs";

let prisma: PrismaClient | null = null;

export function ensureTestDatabaseUrl() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) return false;
  if (url.includes("USER:PASSWORD") || url.includes("postgres:password")) {
    return false;
  }
  if (!url.includes("lingxi_test")) {
    throw new Error("Refusing to run DB tests: TEST_DATABASE_URL must point to lingxi_test");
  }
  process.env.DATABASE_URL = url;
  return true;
}

export function getTestPrisma() {
  if (!ensureTestDatabaseUrl()) return null;
  prisma ??= new PrismaClient();
  return prisma;
}

export async function cleanupTestData(client: PrismaClient) {
  await client.retentionPolicy.deleteMany();
  await client.auditLog.deleteMany({ where: { OR: [{ actorEmail: { contains: "@lingxi.local" } }, { action: { startsWith: "TEST_" } }] } });
  await client.usageRecord.deleteMany({ where: { user: { email: { contains: "@lingxi.local" } } } });
  await client.toolTask.deleteMany({ where: { OR: [{ taskName: { startsWith: "TEST-" } }, { user: { email: { contains: "@lingxi.local" } } }] } });
  await client.session.deleteMany({ where: { user: { email: { contains: "@lingxi.local" } } } });
  await client.activationCode.deleteMany({ where: { code: { startsWith: "TEST-CODE-" } } });
  await client.apiProviderConfig.deleteMany({ where: { name: { startsWith: "TEST-" } } });
  await client.userQuota.deleteMany({ where: { user: { email: { contains: "@lingxi.local" } } } });
  await client.user.deleteMany({ where: { email: { contains: "@lingxi.local" } } });
}

export async function createTestUser(client: PrismaClient, suffix: string, quota = 10) {
  return client.user.create({
    data: {
      email: `test-user-${suffix}@lingxi.local`,
      name: `TEST user ${suffix}`,
      status: UserStatus.ACTIVE,
      role: UserRole.USER,
      passwordHash: await bcrypt.hash("User123456", 4),
      quota: {
        create: {
          totalQuota: quota,
          usedQuota: 0,
          remainingQuota: quota,
        },
      },
    },
  });
}

export async function createTestAdmin(client: PrismaClient, suffix: string) {
  return client.user.create({
    data: {
      email: `test-admin-${suffix}@lingxi.local`,
      name: `TEST admin ${suffix}`,
      status: UserStatus.ACTIVE,
      role: UserRole.ADMIN,
      passwordHash: await bcrypt.hash("Admin123456", 4),
      quota: {
        create: {
          totalQuota: 100,
          usedQuota: 0,
          remainingQuota: 100,
        },
      },
    },
  });
}

export async function disconnectTestPrisma() {
  if (prisma) {
    await prisma.$disconnect();
    prisma = null;
  }
}
