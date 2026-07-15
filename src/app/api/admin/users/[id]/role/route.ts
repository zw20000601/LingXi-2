import { getRequestMeta } from "@/lib/audit";
import { changeUserRole, roleChangeSchema, UserGovernanceError } from "@/lib/admin/user-governance";
import { requireAdmin } from "@/lib/permissions";
import { fail, handleRouteError, ok } from "@/lib/response";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  try {
    const { user, response } = await requireAdmin();
    if (response || !user) return response;
    const input = roleChangeSchema.parse(await request.json());
    const target = await changeUserRole(user, params.id, input.role, getRequestMeta(request));
    return ok({ user: target });
  } catch (error) {
    if (error instanceof UserGovernanceError) return fail(error.message, error.status, error.code);
    return handleRouteError(error);
  }
}
