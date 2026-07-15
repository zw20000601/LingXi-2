import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";
import { fail, handleRouteError, ok } from "@/lib/response";
import { getRequestMeta, writeAuditLog } from "@/lib/audit";
import { checkRateLimit, rateWindows } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

function parsePositiveInt(value: string | null, fallback: number, max: number) {
  if (value === null) return fallback;
  if (!/^\d+$/.test(value)) return null;
  const next = Number(value);
  if (next < 1 || next > max) return null;
  return next;
}

function parseDateParam(value: string | null) {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function safeMetadata(metadata: unknown) {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return null;
  const source = metadata as Record<string, unknown>;
  const safeKeys = ["candidateCount", "totalCandidateBytes", "missingOnDiskCount", "orphanOnDiskCount", "suspiciousTaskFileCount", "oldPolicy", "newPolicy", "changedFields", "limit", "filters"];
  return Object.fromEntries(safeKeys.filter((key) => key in source).map((key) => [key, source[key]]));
}

export async function GET(request: Request) {
  try {
    const { user, response } = await requireAdmin();
    if (response || !user) return response;
    const meta = getRequestMeta(request);
    const limited = await checkRateLimit({ key: `admin:${user.id}:audit`, limit: 120, windowMs: rateWindows.tenMinutes, actorUserId: user.id, actorEmail: user.email, ...meta });
    if (limited) return limited;

    const { searchParams } = new URL(request.url);
    const page = parsePositiveInt(searchParams.get("page"), 1, 100000);
    const pageSize = parsePositiveInt(searchParams.get("pageSize"), 20, 100);
    const dateFrom = parseDateParam(searchParams.get("dateFrom"));
    const dateTo = parseDateParam(searchParams.get("dateTo"));
    if (!page || !pageSize) return fail("Invalid pagination parameters", 400, "INVALID_QUERY");
    if (dateFrom === null || dateTo === null) return fail("Invalid date range", 400, "INVALID_QUERY");
    const action = searchParams.get("action") ?? undefined;
    const actorEmail = searchParams.get("actorEmail") ?? undefined;
    const targetType = searchParams.get("targetType") ?? undefined;
    const where = {
      ...(action ? { action } : {}),
      ...(actorEmail ? { actorEmail: { contains: actorEmail, mode: "insensitive" as const } } : {}),
      ...(targetType ? { targetType } : {}),
      ...(dateFrom || dateTo
        ? {
            createdAt: {
              ...(dateFrom ? { gte: dateFrom } : {}),
              ...(dateTo ? { lte: dateTo } : {}),
            },
          }
        : {}),
    };
    const [items, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.auditLog.count({ where }),
    ]);
    await writeAuditLog({ actorUserId: user.id, actorEmail: user.email, action: "ADMIN_VIEW_AUDIT_LOGS", ...meta });
    return ok({
      items: items.map((item) => ({ ...item, metadata: safeMetadata(item.metadata) })),
      total,
      page,
      pageSize,
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
