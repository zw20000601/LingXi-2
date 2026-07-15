import { getRequestMeta } from "@/lib/audit";
import { changeUserQuota, quotaChangeSchema, UserGovernanceError } from "@/lib/admin/user-governance";
import { requireAdmin } from "@/lib/permissions";
import { fail, handleRouteError, ok } from "@/lib/response";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  try {
    const { user, response } = await requireAdmin();
    if (response || !user) return response;
    const input = quotaChangeSchema.parse(await request.json());
    const quota = await changeUserQuota(user, params.id, input, getRequestMeta(request));
    return ok({ quota });
  } catch (error) {
    if (error instanceof UserGovernanceError) return fail(error.message, error.status, error.code);
    return handleRouteError(error);
  }
}
