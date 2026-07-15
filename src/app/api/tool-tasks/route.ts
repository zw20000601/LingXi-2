import { ToolType } from "@prisma/client";
import { prisma } from "@/lib/db";
import { consumeQuotaForTask, getToolQuotaCost } from "@/lib/quota";
import { requireUser } from "@/lib/permissions";
import { fail, handleRouteError, ok } from "@/lib/response";
import { toolTaskSchema } from "@/lib/validators";
import { getRequestMeta, writeAuditLog } from "@/lib/audit";
import { checkRateLimit, rateWindows } from "@/lib/rate-limit";
import { listUserTasks } from "@/lib/task-center";

export const dynamic = "force-dynamic";

const toolNames: Record<ToolType, string> = {
  VIDEO: "视频工具",
  DOCUMENT: "文档转换",
  PPT: "PPT工具",
  PDF: "PDF工具",
  IMAGE: "图片工具",
  AI_TEXT: "AI文案",
};

export async function POST(request: Request) {
  try {
    const { user, response } = await requireUser();
    if (response || !user) return response;
    const meta = getRequestMeta(request);
    const limited = await checkRateLimit({
      key: `tool-task:${user.id}`,
      limit: 30,
      windowMs: rateWindows.tenMinutes,
      actorUserId: user.id,
      actorEmail: user.email,
      ...meta,
    });
    if (limited) return limited;

    const body = toolTaskSchema.parse(await request.json());
    const idempotencyKey = body.idempotencyKey ?? request.headers.get("idempotency-key") ?? undefined;
    const parsed = toolTaskSchema.parse({ ...body, idempotencyKey });
    const toolType = body.toolType as ToolType;
    const result = await consumeQuotaForTask({
      userId: user.id,
      toolType,
      toolName: toolNames[toolType],
      taskName: body.taskName,
      costQuota: body.costQuota ?? getToolQuotaCost(toolType),
      inputName: body.inputName,
      inputUrl: body.inputUrl,
      idempotencyKey: parsed.idempotencyKey,
    });
    await writeAuditLog({
      actorUserId: user.id,
      actorEmail: user.email,
      action: result.duplicate ? "TOOL_TASK_DUPLICATE_RETURNED" : "TOOL_TASK_CREATED",
      targetType: "ToolTask",
      targetId: result.task.id,
      ...meta,
      metadata: { toolType, taskName: body.taskName },
    });
    return ok(result, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "QUOTA_NOT_ENOUGH") {
      const { user } = await requireUser();
      if (user) await writeAuditLog({ actorUserId: user.id, actorEmail: user.email, action: "TOOL_TASK_QUOTA_INSUFFICIENT" });
      return fail("剩余次数不足，请前往个人中心兑换卡密或补充额度", 402, "QUOTA_NOT_ENOUGH");
    }
    return handleRouteError(error);
  }
}

export async function GET(request: Request) {
  try {
    const { user, response } = await requireUser();
    if (response || !user) return response;
    const { searchParams } = new URL(request.url);
    const limit = Math.min(Number(searchParams.get("limit") ?? 20), 50);
    const tasks = await listUserTasks(user.id, Number.isFinite(limit) ? limit : 20);
    return ok({ tasks });
  } catch (error) {
    return handleRouteError(error);
  }
}
