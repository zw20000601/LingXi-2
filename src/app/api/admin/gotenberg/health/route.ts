import { getRequestMeta } from "@/lib/audit";
import { checkGotenbergHealth } from "@/lib/gotenberg/client";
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
      key: `admin:${user.id}:gotenberg-health`,
      limit: 120,
      windowMs: rateWindows.tenMinutes,
      actorUserId: user.id,
      actorEmail: user.email,
      ...meta,
    });
    if (limited) return limited;

    return ok(await checkGotenbergHealth());
  } catch (error) {
    return handleRouteError(error);
  }
}
