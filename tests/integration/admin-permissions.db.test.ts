import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { cleanupTestData, createTestAdmin, createTestUser, disconnectTestPrisma, getTestPrisma } from "../helpers/test-db";
import { maskSecret } from "@/lib/security";

const prisma = getTestPrisma();
const describeDb = prisma ? describe : describe.skip;

describeDb("admin permissions DB integration", () => {
  beforeEach(async () => {
    await cleanupTestData(prisma!);
  });

  afterAll(async () => {
    await cleanupTestData(prisma!);
    await disconnectTestPrisma();
  });

  it("separates normal users and admins in database state", async () => {
    const user = await createTestUser(prisma!, "rbac-user");
    const admin = await createTestAdmin(prisma!, "rbac-admin");
    expect(user.role).toBe("USER");
    expect(admin.role).toBe("ADMIN");
  });

  it("api config test data can be returned masked without apiKeyEncrypted", async () => {
    const config = await prisma!.apiProviderConfig.create({
      data: {
        name: "TEST-provider",
        type: "DOCUMENT",
        apiKeyEncrypted: "sk-test-super-secret-abcd",
        status: "ENABLED",
        priority: 1,
      },
    });

    const responseShape = {
      id: config.id,
      name: config.name,
      maskedKey: maskSecret(config.apiKeyEncrypted),
    };

    expect(responseShape.maskedKey).toBe("sk-****abcd");
    expect("apiKeyEncrypted" in responseShape).toBe(false);
  });

  it("audit logs store actor and action for admin-visible events", async () => {
    const admin = await createTestAdmin(prisma!, "audit-admin");
    await prisma!.auditLog.create({
      data: {
        actorUserId: admin.id,
        actorEmail: admin.email,
        action: "TEST_ADMIN_VIEW_USERS",
      },
    });
    const logs = await prisma!.auditLog.findMany({ where: { actorUserId: admin.id } });
    expect(logs).toHaveLength(1);
    expect(logs[0].action).toBe("TEST_ADMIN_VIEW_USERS");
  });
});
