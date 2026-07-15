import { ToolType } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/permissions";
import { fail, ok } from "@/lib/response";
import { getRequestMeta, writeAuditLog } from "@/lib/audit";
import { checkRateLimit, rateWindows } from "@/lib/rate-limit";
import { consumeQuotaForTask } from "@/lib/quota";
import { GotenbergError } from "@/lib/gotenberg/errors";
import { convertUrlToPdfWithGotenberg } from "@/lib/gotenberg/url";
import { normalizeUrlPolicyCode, validatePublicUrl, UrlPolicyError } from "@/lib/security/url-policy";
import { saveTaskOutputFile } from "@/lib/pdf/api";
import { getRequestId, logEvent } from "@/lib/logger";

export const dynamic = "force-dynamic";

const requestSchema = z.object({
  url: z.string().min(1).max(2048),
  orientation: z.enum(["portrait", "landscape"]).default("portrait"),
  printBackground: z.boolean().default(true),
  idempotencyKey: z.string().min(12).max(160).optional(),
});

function getIdempotencyKey(request: Request, body: { idempotencyKey?: string }) {
  return request.headers.get("idempotency-key") ?? body.idempotencyKey;
}

const publicErrorMessages = {
  INVALID_URL: "请输入正确的网页地址",
  URL_TOO_LONG: "网页地址过长",
  UNSUPPORTED_PROTOCOL: "仅支持 HTTP 或 HTTPS 地址",
  CREDENTIALS_NOT_ALLOWED: "该地址不允许包含账号或密码",
  PORT_NOT_ALLOWED: "仅支持默认的 HTTP 或 HTTPS 端口",
  HOST_NOT_ALLOWED: "该地址不允许访问",
  PRIVATE_IP_NOT_ALLOWED: "该地址不允许访问",
  DNS_RESOLUTION_FAILED: "当前网页无法访问",
  CONVERSION_TIMEOUT: "网页转换超时，请稍后重试",
  CONVERSION_FAILED: "网页转换失败，请稍后重试",
  QUOTA_EXCEEDED: "可用额度不足",
  UNAUTHORIZED: "请先登录后再使用",
  RATE_LIMITED: "操作过于频繁，请稍后重试",
} as const;

type PublicErrorCode = keyof typeof publicErrorMessages;

function publicError(code: PublicErrorCode, status = 400) {
  return { code, message: publicErrorMessages[code], status };
}

function classifyFailure(error: unknown) {
  if (error instanceof UrlPolicyError) {
    const code = normalizeUrlPolicyCode(error.code);
    return publicError(code);
  }
  if (error instanceof z.ZodError) return publicError("INVALID_URL");
  if (error instanceof GotenbergError && error.code === "GOTENBERG_TIMEOUT") return publicError("CONVERSION_TIMEOUT");
  if (error instanceof Error && error.message === "QUOTA_NOT_ENOUGH") return publicError("QUOTA_EXCEEDED", 402);
  return publicError("CONVERSION_FAILED");
}

export async function POST(request: Request) {
  const meta = getRequestMeta(request);
  const requestId = getRequestId(request);
  const startedAt = Date.now();
  let taskId: string | undefined;
  let userContext: { id: string; email: string } | undefined;

  try {
    const { user, response } = await requireUser();
    if (response || !user) return response;
    userContext = { id: user.id, email: user.email };

    const limited = await checkRateLimit({ key: `url-to-pdf:${user.id}`, limit: 20, windowMs: rateWindows.tenMinutes, actorUserId: user.id, actorEmail: user.email, ...meta });
    if (limited) return limited;

    const body = requestSchema.parse(await request.json());
    const idempotencyKey = getIdempotencyKey(request, body);
    if (!idempotencyKey) return fail("Missing idempotency key", 400, "IDEMPOTENCY_KEY_REQUIRED");

    const safeUrl = await validatePublicUrl(body.url);
    const created = await consumeQuotaForTask({
      userId: user.id,
      toolType: ToolType.PDF,
      toolName: "URL to PDF",
      taskName: "URL to PDF",
      inputUrl: safeUrl.logUrl,
      costQuota: 2,
      idempotencyKey,
      recordUsage: false,
    });
    taskId = created.task.id;
    logEvent("INFO", "task.created", { requestId, userId: user.id, taskId, toolType: "URL_TO_PDF" });

    if (created.duplicate) {
      await writeAuditLog({ actorUserId: user.id, actorEmail: user.email, action: "URL_TO_PDF_DUPLICATE_RETURNED", targetType: "ToolTask", targetId: taskId, ...meta });
      return ok({ task: { ...created.task, downloadUrl: created.task.status === "SUCCESS" ? `/api/tool-tasks/${created.task.id}/download` : null }, quota: created.quota, duplicate: true });
    }

    await prisma.toolTask.update({ where: { id: taskId }, data: { status: "PROCESSING" } });
    logEvent("INFO", "conversion.started", { requestId, taskId, toolType: "URL_TO_PDF", startTime: new Date(startedAt).toISOString() });
    await writeAuditLog({ actorUserId: user.id, actorEmail: user.email, action: "URL_TO_PDF_STARTED", targetType: "ToolTask", targetId: taskId, ...meta, metadata: { hostname: safeUrl.hostname, url: safeUrl.logUrl, orientation: body.orientation } });

    const pdf = await convertUrlToPdfWithGotenberg({
      url: safeUrl.normalizedUrl,
      orientation: body.orientation,
      printBackground: body.printBackground,
    });

    await saveTaskOutputFile({ taskId, userId: user.id, originalName: `${safeUrl.hostname}.pdf`, bytes: pdf });
    await prisma.usageRecord.create({
      data: {
        userId: user.id,
        taskId,
        toolType: ToolType.PDF,
        toolName: "URL to PDF",
        costQuota: created.task.costQuota,
        status: "SUCCESS",
        message: "URL to PDF succeeded",
      },
    });

    const task = await prisma.toolTask.findUniqueOrThrow({ where: { id: taskId } });
    await writeAuditLog({ actorUserId: user.id, actorEmail: user.email, action: "URL_TO_PDF_SUCCESS", targetType: "ToolTask", targetId: taskId, ...meta, metadata: { hostname: safeUrl.hostname } });
    logEvent("INFO", "conversion.succeeded", { requestId, taskId, toolType: "URL_TO_PDF", durationMs: Date.now() - startedAt });

    return ok({ task: { ...task, downloadUrl: `/api/tool-tasks/${task.id}/download` }, quota: created.quota, downloadUrl: `/api/tool-tasks/${task.id}/download` });
  } catch (error) {
    const failure = classifyFailure(error);
    logEvent("ERROR", "conversion.failed", { requestId, taskId, toolType: "URL_TO_PDF", errorCode: failure.code });

    if (taskId) {
      await prisma.toolTask.update({ where: { id: taskId }, data: { status: "FAILED", errorMessage: failure.message } }).catch(() => null);
      const task = await prisma.toolTask.findUnique({ where: { id: taskId } }).catch(() => null);
      if (task) {
        await prisma.usageRecord
          .create({
            data: {
              userId: task.userId,
              taskId,
              toolType: task.toolType,
              toolName: task.taskName,
              costQuota: task.costQuota,
              status: "FAILED",
              message: failure.message,
            },
          })
          .catch(() => null);
      }
      await writeAuditLog({ actorUserId: userContext?.id, actorEmail: userContext?.email, action: "URL_TO_PDF_FAILED", targetType: "ToolTask", targetId: taskId, ...meta, metadata: { code: failure.code, message: failure.message } });
    } else if (userContext) {
      await writeAuditLog({ actorUserId: userContext.id, actorEmail: userContext.email, action: "URL_TO_PDF_REJECTED", ...meta, metadata: { code: failure.code, message: failure.message } });
    }

    return fail(failure.message, failure.status, failure.code);
  }
}
