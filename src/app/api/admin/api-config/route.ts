import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";
import { handleRouteError, ok } from "@/lib/response";
import { getRequestMeta, writeAuditLog } from "@/lib/audit";
import { checkRateLimit, rateWindows } from "@/lib/rate-limit";
import { maskSecret } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { user, response } = await requireAdmin();
    if (response || !user) return response;
    const meta = getRequestMeta(request);
    const limited = await checkRateLimit({ key: `admin:${user.id}:api-config`, limit: 120, windowMs: rateWindows.tenMinutes, actorUserId: user.id, actorEmail: user.email, ...meta });
    if (limited) return limited;
    const configs = await prisma.apiProviderConfig.findMany({
      orderBy: [{ priority: "asc" }, { createdAt: "desc" }],
    });
    await writeAuditLog({ actorUserId: user.id, actorEmail: user.email, action: "ADMIN_VIEW_API_CONFIG", ...meta });
    return ok({
      configs: configs.map(({ apiKeyEncrypted, ...config }) => ({
        ...config,
        maskedKey: maskSecret(apiKeyEncrypted),
      })),
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
