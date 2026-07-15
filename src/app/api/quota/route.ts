import { getOrCreateQuota } from "@/lib/quota";
import { requireUser } from "@/lib/permissions";
import { handleRouteError, ok } from "@/lib/response";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { user, response } = await requireUser();
    if (response || !user) return response;
    const quota = await getOrCreateQuota(user.id);
    return ok({ quota });
  } catch (error) {
    return handleRouteError(error);
  }
}
