import { prisma } from "@/lib/db";
import { createSession, getSessionCookieOptions, hashPassword, SESSION_COOKIE, toSafeUser } from "@/lib/auth";
import { handleRouteError, fail, ok } from "@/lib/response";
import { registerSchema } from "@/lib/validators";
import { getRequestMeta, writeAuditLog } from "@/lib/audit";
import { checkRateLimit, rateWindows } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const meta = getRequestMeta(request);
    const limited = await checkRateLimit({ key: `register:${meta.ip}`, limit: 3, windowMs: rateWindows.tenMinutes, ...meta });
    if (limited) return limited;
    const body = registerSchema.parse(await request.json());
    const exists = await prisma.user.findUnique({ where: { email: body.email } });
    if (exists) return fail("该邮箱已注册", 409, "EMAIL_EXISTS");

    const user = await prisma.user.create({
      data: {
        email: body.email,
        name: body.name,
        passwordHash: await hashPassword(body.password),
        quota: {
          create: {
            totalQuota: 20,
            usedQuota: 0,
            remainingQuota: 20,
          },
        },
      },
    });

    const session = await createSession(user.id);
    await writeAuditLog({ action: "USER_REGISTER", actorUserId: user.id, actorEmail: user.email, ...meta });
    const response = ok({ user: toSafeUser(user) });
    response.cookies.set(SESSION_COOKIE, session.token, getSessionCookieOptions(session.expiresAt));
    return response;
  } catch (error) {
    return handleRouteError(error);
  }
}
