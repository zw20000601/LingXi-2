import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";
import { handleRouteError, ok } from "@/lib/response";
import { getRequestMeta, writeAuditLog } from "@/lib/audit";
import { checkRateLimit, rateWindows } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { user, response } = await requireAdmin();
    if (response || !user) return response;
    const meta = getRequestMeta(request);
    const limited = await checkRateLimit({ key: `admin:${user.id}:stats`, limit: 120, windowMs: rateWindows.tenMinutes, actorUserId: user.id, actorEmail: user.email, ...meta });
    if (limited) return limited;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [registeredUsers, apiCalls, failedTasks, recentTasks] = await Promise.all([
      prisma.user.count(),
      prisma.usageRecord.count({ where: { createdAt: { gte: today } } }),
      prisma.toolTask.count({ where: { status: "FAILED", createdAt: { gte: today } } }),
      prisma.toolTask.findMany({
        orderBy: { createdAt: "desc" },
        take: 10,
        include: { user: { select: { email: true, name: true } } },
      }),
    ]);

    await writeAuditLog({ actorUserId: user.id, actorEmail: user.email, action: "ADMIN_VIEW_STATS", ...meta });
    return ok({
      stats: {
        todayVisits: 0,
        todayUsageCount: apiCalls,
        registeredUsers,
        apiCalls,
        failedTasks,
      },
      recentTasks,
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
