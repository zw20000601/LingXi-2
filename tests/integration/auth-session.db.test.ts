import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createRawSessionToken, getCurrentUserBySessionToken, hashSessionToken, SESSION_COOKIE } from "@/lib/auth";
import { UserStatus } from "@prisma/client";
import { cleanupTestData, createTestUser, disconnectTestPrisma, getTestPrisma } from "../helpers/test-db";

const prisma = getTestPrisma();
const describeDb = prisma ? describe : describe.skip;

describeDb("auth session DB integration", () => {
  beforeEach(async () => {
    await cleanupTestData(prisma!);
  });

  afterAll(async () => {
    await cleanupTestData(prisma!);
    await disconnectTestPrisma();
  });

  it("stores only token hash and can resolve user by cookie token hash", async () => {
    const user = await createTestUser(prisma!, "session-hash", 10);
    const rawToken = createRawSessionToken();
    const tokenHash = hashSessionToken(rawToken);
    await prisma!.session.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt: new Date(Date.now() + 86400000),
      },
    });

    const session = await prisma!.session.findUnique({
      where: { tokenHash: hashSessionToken(rawToken) },
      include: { user: true },
    });

    expect(session?.user.email).toBe(user.email);
    expect(session?.tokenHash).toBe(tokenHash);
    expect(session?.tokenHash).not.toBe(rawToken);
    expect(SESSION_COOKIE).toBe("lingxi_session");
  });

  it("rejects an existing session after its user is disabled", async () => {
    const user = await createTestUser(prisma!, "session-disabled", 10);
    const token = createRawSessionToken();
    await prisma!.session.create({ data: { userId: user.id, tokenHash: hashSessionToken(token), expiresAt: new Date(Date.now() + 86400000) } });
    await prisma!.user.update({ where: { id: user.id }, data: { status: UserStatus.DISABLED } });

    await expect(getCurrentUserBySessionToken(token)).resolves.toBeNull();
  });
});
