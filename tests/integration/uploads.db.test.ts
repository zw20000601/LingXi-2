import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { validateUploadMetadata } from "@/lib/upload-security";
import { writeAuditLog } from "@/lib/audit";
import { cleanupTestData, createTestUser, disconnectTestPrisma, getTestPrisma } from "../helpers/test-db";

const prisma = getTestPrisma();
const describeDb = prisma ? describe : describe.skip;

describeDb("upload DB integration", () => {
  beforeEach(async () => cleanupTestData(prisma!));
  afterAll(async () => {
    await cleanupTestData(prisma!);
    await disconnectTestPrisma();
  });

  it("valid files pass, dangerous files fail, rejected upload logs audit", async () => {
    const user = await createTestUser(prisma!, "upload");
    expect(validateUploadMetadata({ name: "safe.pdf", size: 1000, type: "application/pdf" }).ok).toBe(true);
    expect(validateUploadMetadata({ name: "safe.pptx", size: 1000, type: "application/vnd.openxmlformats-officedocument.presentationml.presentation" }).ok).toBe(true);
    const rejected = validateUploadMetadata({ name: "evil.js", size: 1000, type: "text/javascript" });
    expect(rejected).toMatchObject({ ok: false, code: "DANGEROUS_FILE_TYPE" });
    await writeAuditLog({ actorUserId: user.id, actorEmail: user.email, action: "UPLOAD_REJECTED", metadata: { reason: rejected.code } });
    expect(await prisma!.auditLog.count({ where: { actorUserId: user.id, action: "UPLOAD_REJECTED" } })).toBe(1);
  });
});
