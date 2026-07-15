import { getRequestMeta, writeAuditLog } from "@/lib/audit";
import { listAdminTasks } from "@/lib/admin/task-governance";
import { requireAdmin } from "@/lib/permissions";
import { checkRateLimit, rateWindows } from "@/lib/rate-limit";
import { handleRouteError, ok } from "@/lib/response";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { user, response } = await requireAdmin();
    if (response || !user) return response;
    const meta = getRequestMeta(request);
    const limited = await checkRateLimit({
      key: `admin:${user.id}:tool-tasks`,
      limit: 120,
      windowMs: rateWindows.tenMinutes,
      actorUserId: user.id,
      actorEmail: user.email,
      ...meta,
    });
    if (limited) return limited;

    const payload = await listAdminTasks(new URL(request.url).searchParams);
    await writeAuditLog({
      actorUserId: user.id,
      actorEmail: user.email,
      action: "ADMIN_VIEW_TOOL_TASKS",
      targetType: "ToolTask",
      ...meta,
    });
    return ok(payload);
  } catch (error) {
    return handleRouteError(error);
  }
}
