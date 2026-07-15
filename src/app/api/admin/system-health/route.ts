import { getRequestMeta, writeAuditLog } from "@/lib/audit";
import { getSystemHealth } from "@/lib/admin/system-health";
import { requireAdmin } from "@/lib/permissions";
import { checkRateLimit, rateWindows } from "@/lib/rate-limit";
import { handleRouteError, ok } from "@/lib/response";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { user, response } = await requireAdmin();
    if (response || !user) return response;
    const meta = getRequestMeta(request);
    const limited = await checkRateLimit({ key: `admin:${user.id}:system-health`, limit: 30, windowMs: rateWindows.tenMinutes, actorUserId: user.id, actorEmail: user.email, ...meta });
    if (limited) return limited;
    const health = await getSystemHealth();
    await writeAuditLog({ actorUserId: user.id, actorEmail: user.email, action: "ADMIN_VIEW_SYSTEM_HEALTH", ...meta });
    return ok(health);
  } catch (error) {
    return handleRouteError(error);
  }
}
