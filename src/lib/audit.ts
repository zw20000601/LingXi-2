import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { logEvent } from "@/lib/logger";

export function getRequestMeta(request: Request) {
  const forwardedFor = request.headers.get("x-forwarded-for");
  return {
    ip: forwardedFor?.split(",")[0]?.trim() ?? request.headers.get("x-real-ip") ?? "local",
    userAgent: request.headers.get("user-agent") ?? undefined,
  };
}

export async function writeAuditLog(input: {
  actorUserId?: string;
  actorEmail?: string;
  action: string;
  targetType?: string;
  targetId?: string;
  ip?: string;
  userAgent?: string;
  metadata?: Prisma.InputJsonValue;
}) {
  try {
    await prisma.auditLog.create({ data: input });
  } catch (error) {
    logEvent("WARN", "audit.write_failed", {
      action: input.action,
      targetType: input.targetType,
      errorName: error instanceof Error ? error.name : "UnknownError",
    });
  }
}
