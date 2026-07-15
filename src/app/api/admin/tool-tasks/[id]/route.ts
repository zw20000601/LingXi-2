import { getRequestMeta, writeAuditLog } from "@/lib/audit";
import { getAdminTaskDetail } from "@/lib/admin/task-governance";
import { requireAdmin } from "@/lib/permissions";
import { checkRateLimit, rateWindows } from "@/lib/rate-limit";
import { fail, handleRouteError, ok } from "@/lib/response";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: { id: string } }) {
  try {
    const { user, response } = await requireAdmin();
    if (response || !user) return response;
    const meta = getRequestMeta(request);
    const limited = await checkRateLimit({
      key: `admin:${user.id}:tool-task-detail`,
      limit: 120,
      windowMs: rateWindows.tenMinutes,
      actorUserId: user.id,
      actorEmail: user.email,
      ...meta,
    });
    if (limited) return limited;

    const task = await getAdminTaskDetail(params.id);
    if (!task) return fail("Task not found", 404, "TASK_NOT_FOUND");
    await writeAuditLog({
      actorUserId: user.id,
      actorEmail: user.email,
      action: "ADMIN_VIEW_TOOL_TASK_DETAIL",
      targetType: "ToolTask",
      targetId: params.id,
      ...meta,
    });
    return ok({ task });
  } catch (error) {
    return handleRouteError(error);
  }
}
