import { clearSession } from "@/lib/auth";
import { getCurrentUser } from "@/lib/auth";
import { getRequestMeta, writeAuditLog } from "@/lib/audit";
import { handleRouteError, ok } from "@/lib/response";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    await clearSession();
    if (user) await writeAuditLog({ action: "AUTH_LOGOUT", actorUserId: user.id, actorEmail: user.email, ...getRequestMeta(request) });
    return ok({ success: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
