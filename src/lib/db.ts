import { PrismaClient } from "@prisma/client";

if (
  process.env.NODE_ENV === "test" &&
  process.env.TEST_DATABASE_URL?.includes("lingxi_test") &&
  !process.env.TEST_DATABASE_URL.includes("USER:PASSWORD") &&
  !process.env.TEST_DATABASE_URL.includes("postgres:password")
) {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
}

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
