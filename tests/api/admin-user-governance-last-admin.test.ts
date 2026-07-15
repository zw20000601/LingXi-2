import { beforeEach, describe, expect, it, vi } from "vitest";
import { UserRole, UserStatus } from "@prisma/client";

const transaction = vi.fn();
const getOrCreateQuota = vi.fn();

vi.mock("@/lib/db", () => ({ prisma: { $transaction: transaction } }));
vi.mock("@/lib/quota", () => ({ getOrCreateQuota }));

describe("last active admin guard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    transaction.mockImplementation((work: (tx: unknown) => unknown) => work({
      user: {
        findUnique: vi.fn().mockResolvedValue({ id: "target", role: UserRole.ADMIN, status: UserStatus.ACTIVE }),
        count: vi.fn().mockResolvedValue(1),
        update: vi.fn(),
      },
      auditLog: { create: vi.fn() },
    }));
  });

  it("blocks demotion and disable when target is the final active admin", async () => {
    const { changeUserRole, changeUserStatus } = await import("@/lib/admin/user-governance");
    const actor = { id: "actor", email: "admin@lingxi.local", role: UserRole.ADMIN };

    await expect(changeUserRole(actor, "target", UserRole.USER)).rejects.toMatchObject({ code: "LAST_ACTIVE_ADMIN_PROTECTED" });
    await expect(changeUserStatus(actor, "target", UserStatus.DISABLED)).rejects.toMatchObject({ code: "LAST_ACTIVE_ADMIN_PROTECTED" });
    expect(transaction).toHaveBeenCalledTimes(2);
  });
});
