import { PrismaClient, UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function hashPassword(password: string) {
  const rounds = Number(process.env.PASSWORD_SALT_ROUNDS ?? 10);
  return bcrypt.hash(password, rounds);
}

async function main() {
  const admin = await prisma.user.upsert({
    where: { email: "admin@lingxi.local" },
    update: {},
    create: {
      email: "admin@lingxi.local",
      name: "Lingxi Admin",
      role: UserRole.ADMIN,
      passwordHash: await hashPassword("Admin123456"),
      quota: {
        create: {
          totalQuota: 1000,
          usedQuota: 0,
          remainingQuota: 1000,
        },
      },
    },
  });

  await prisma.user.upsert({
    where: { email: "user@lingxi.local" },
    update: {},
    create: {
      email: "user@lingxi.local",
      name: "Lingxi User",
      role: UserRole.USER,
      passwordHash: await hashPassword("User123456"),
      quota: {
        create: {
          totalQuota: 100,
          usedQuota: 0,
          remainingQuota: 100,
        },
      },
    },
  });

  await prisma.membershipPlan.createMany({
    data: [
      { name: "免费版", description: "适合轻量体验", type: "FREE", monthlyQuota: 20, durationDays: 30, priceCents: 0 },
      { name: "专业版", description: "适合高频办公和学习", type: "PRO", monthlyQuota: 500, durationDays: 30, priceCents: 2900 },
      { name: "VIP版", description: "适合小团队和内容创作", type: "VIP", monthlyQuota: 2000, durationDays: 30, priceCents: 9900 },
    ],
    skipDuplicates: true,
  });

  await prisma.activationCode.createMany({
    data: [
      { code: "LINGXI-TEST-100", name: "本地测试 100 次", quotaValue: 100, createdById: admin.id },
      { code: "LINGXI-TEST-500", name: "本地测试 500 次", quotaValue: 500, createdById: admin.id },
    ],
    skipDuplicates: true,
  });

  await prisma.announcement.createMany({
    data: [
      { title: "欢迎使用灵析", content: "第一阶段后端基础能力已接入。", status: "PUBLISHED", publishedAt: new Date() },
      { title: "本地测试说明", content: "测试账号仅用于本地开发，上线前请删除或修改。", status: "PUBLISHED", publishedAt: new Date() },
    ],
    skipDuplicates: true,
  });

  await prisma.retentionPolicy.upsert({
    where: { name: "default" },
    update: {},
    create: {
      name: "default",
      successOutputRetentionDays: 30,
      failedOutputRetentionDays: 7,
      tmpRetentionHours: 24,
      staleProcessingHours: 24,
      maxDryRunLimit: 200,
      maxExportLimit: 1000,
      isActive: true,
      updatedByUserId: admin.id,
    },
  });
}

main()
  .finally(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
