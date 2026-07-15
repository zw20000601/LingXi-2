import { ActivationCodeStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { addQuota } from "@/lib/quota";
import { requireUser } from "@/lib/permissions";
import { fail, handleRouteError, ok } from "@/lib/response";
import { redeemCodeSchema } from "@/lib/validators";
import { getRequestMeta, writeAuditLog } from "@/lib/audit";
import { checkRateLimit, rateWindows } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const { user, response } = await requireUser();
    if (response || !user) return response;
    const meta = getRequestMeta(request);
    const limited = await checkRateLimit({ key: `redeem:${user.id}`, limit: 10, windowMs: rateWindows.tenMinutes, actorUserId: user.id, actorEmail: user.email, ...meta });
    if (limited) return limited;

    const body = redeemCodeSchema.parse(await request.json());
    const result = await prisma.$transaction(async (tx) => {
      const activationCode = await tx.activationCode.findUnique({
        where: { code: body.code.toUpperCase() },
      });

      if (!activationCode) throw new Error("CODE_NOT_FOUND");
      if (activationCode.status !== ActivationCodeStatus.UNUSED) throw new Error("CODE_NOT_AVAILABLE");
      if (activationCode.expiresAt && activationCode.expiresAt <= new Date()) {
        await tx.activationCode.update({
          where: { id: activationCode.id },
          data: { status: ActivationCodeStatus.EXPIRED },
        });
        throw new Error("CODE_EXPIRED");
      }

      const quota = await addQuota(user.id, activationCode.quotaValue, tx);
      await tx.activationCode.update({
        where: { id: activationCode.id },
        data: {
          status: ActivationCodeStatus.USED,
          usedByUserId: user.id,
          usedAt: new Date(),
        },
      });

      return quota;
    });

    await writeAuditLog({ action: "CARD_REDEEM_SUCCESS", actorUserId: user.id, actorEmail: user.email, ...meta, metadata: { code: body.code.toUpperCase() } });
    return ok({ quota: result, message: "兑换成功" });
  } catch (error) {
    const { user } = await requireUser();
    if (user) await writeAuditLog({ action: "CARD_REDEEM_FAILED", actorUserId: user.id, actorEmail: user.email });
    if (error instanceof Error) {
      if (error.message === "CODE_NOT_FOUND") return fail("卡密不存在", 404, "CODE_NOT_FOUND");
      if (error.message === "CODE_NOT_AVAILABLE") return fail("卡密不可用或已使用", 409, "CODE_NOT_AVAILABLE");
      if (error.message === "CODE_EXPIRED") return fail("卡密已过期", 410, "CODE_EXPIRED");
    }
    return handleRouteError(error);
  }
}
