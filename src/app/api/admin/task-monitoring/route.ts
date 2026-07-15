import { getRequestMeta, writeAuditLog } from "@/lib/audit";
import { getTaskMonitoring, MonitoringQueryError } from "@/lib/admin/task-monitoring";
import { requireAdmin } from "@/lib/permissions";
import { checkRateLimit, rateWindows } from "@/lib/rate-limit";
import { fail, handleRouteError, ok } from "@/lib/response";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { user, response } = await requireAdmin();
    if (response || !user) return response;
    const meta = getRequestMeta(request);
    const limited = await checkRateLimit({ key: `admin:${user.id}:task-monitoring`, limit: 120, windowMs: rateWindows.tenMinutes, actorUserId: user.id, actorEmail: user.email, ...meta });
    if (limited) return limited;
    const monitoring = await getTaskMonitoring(new URL(request.url).searchParams);
    await writeAuditLog({ actorUserId: user.id, actorEmail: user.email, action: "ADMIN_VIEW_TASK_MONITORING", ...meta, metadata: { range: monitoring.range } });
    return ok(monitoring);
  } catch (error) {
    if (error instanceof MonitoringQueryError) return fail(error.message, 400, "INVALID_QUERY");
    return handleRouteError(error);
  }
}
