import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/permissions";
import { fail, handleRouteError, ok } from "@/lib/response";
import { getRequestMeta } from "@/lib/audit";
import { getUserTaskDetail, softDeleteUserTask } from "@/lib/task-center";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  try {
    const { user, response } = await requireUser();
    if (response || !user) return response;
    const task = await getUserTaskDetail(params.id, user.id, user.role);
    if (!task) return fail("任务不存在", 404, "TASK_NOT_FOUND");
    if (task.userId !== user.id && user.role !== UserRole.ADMIN) {
      return fail("无权查看该任务", 403, "FORBIDDEN");
    }
    return ok({ task });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  try {
    const { user, response } = await requireUser();
    if (response || !user) return response;
    if (user.role === UserRole.ADMIN) return fail("管理员任务请在后台治理", 400, "ADMIN_TASK_HISTORY_USE_BACKOFFICE");
    const deleted = await softDeleteUserTask(params.id, user.id, user.email, getRequestMeta(request));
    if (!deleted) return fail("任务不存在或已隐藏", 404, "TASK_NOT_FOUND");
    return ok({ taskId: params.id, deleted: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
