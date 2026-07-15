import { TaskStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";
import { fail, handleRouteError, ok } from "@/lib/response";
import { taskStatusSchema } from "@/lib/validators";
import { getRequestMeta, writeAuditLog } from "@/lib/audit";
import { canTransitionTaskStatus } from "@/lib/task-status";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  try {
    const { user, response } = await requireAdmin();
    if (response || !user) return response;
    const body = taskStatusSchema.parse(await request.json());
    const nextStatus = body.status as TaskStatus;
    const task = await prisma.toolTask.findUnique({ where: { id: params.id } });
    if (!task) return fail("任务不存在", 404, "TASK_NOT_FOUND");
    if (!canTransitionTaskStatus(task.status, nextStatus)) {
      return fail("任务状态流转不合法", 400, "INVALID_STATUS_TRANSITION");
    }

    const updated = await prisma.toolTask.update({
      where: { id: task.id },
      data: {
        status: nextStatus,
        errorMessage: nextStatus === TaskStatus.FAILED ? body.errorMessage ?? "任务失败" : task.errorMessage,
        completedAt: nextStatus === TaskStatus.SUCCESS ? new Date() : task.completedAt,
      },
    });
    await writeAuditLog({
      actorUserId: user.id,
      actorEmail: user.email,
      action: "TOOL_TASK_STATUS_UPDATED",
      targetType: "ToolTask",
      targetId: task.id,
      ...getRequestMeta(request),
      metadata: { from: task.status, to: nextStatus },
    });
    return ok({ task: updated });
  } catch (error) {
    return handleRouteError(error);
  }
}
