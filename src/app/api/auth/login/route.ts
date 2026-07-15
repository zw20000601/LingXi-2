import { UserStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { createSession, getSessionCookieOptions, SESSION_COOKIE, toSafeUser, verifyPassword } from "@/lib/auth";
import { fail, handleRouteError, ok } from "@/lib/response";
import { loginSchema } from "@/lib/validators";
import { getRequestMeta, writeAuditLog } from "@/lib/audit";
import { checkRateLimit, rateWindows } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const meta = getRequestMeta(request);
    const limited = await checkRateLimit({ key: `login:${meta.ip}`, limit: 5, windowMs: rateWindows.tenMinutes, ...meta });
    if (limited) return limited;
    const body = loginSchema.parse(await request.json());
    const user = await prisma.user.findUnique({ where: { email: body.email } });
    if (!user) {
      await writeAuditLog({ action: "AUTH_LOGIN_FAILED", actorEmail: body.email, ...meta });
      return fail("邮箱或密码错误", 401, "INVALID_CREDENTIALS");
    }
    if (user.status !== UserStatus.ACTIVE) return fail("账号已停用", 403, "USER_DISABLED");

    const valid = await verifyPassword(body.password, user.passwordHash);
    if (!valid) {
      await writeAuditLog({ action: "AUTH_LOGIN_FAILED", actorUserId: user.id, actorEmail: user.email, ...meta });
      return fail("邮箱或密码错误", 401, "INVALID_CREDENTIALS");
    }

    const session = await createSession(user.id);
    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    await writeAuditLog({ action: "AUTH_LOGIN_SUCCESS", actorUserId: user.id, actorEmail: user.email, ...meta });
    const response = ok({ user: toSafeUser(updatedUser) });
    response.cookies.set(SESSION_COOKIE, session.token, getSessionCookieOptions(session.expiresAt));
    return response;
  } catch (error) {
    return handleRouteError(error);
  }
}
