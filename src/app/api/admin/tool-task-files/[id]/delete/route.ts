import { z } from "zod";
import { getRequestMeta } from "@/lib/audit";
import { deleteTaskFileWithConfirmation, FileGovernanceError } from "@/lib/admin/file-governance";
import { requireAdmin } from "@/lib/permissions";
import { checkRateLimit, rateWindows } from "@/lib/rate-limit";
import { fail, handleRouteError, ok } from "@/lib/response";

export const dynamic = "force-dynamic";

const deleteSchema = z.object({
  confirmText: z.string(),
  reason: z.string().min(1).max(240),
});

export async function POST(request: Request, { params }: { params: { id: string } }) {
  try {
    const { user, response } = await requireAdmin();
    if (response || !user) return response;
    const meta = getRequestMeta(request);
    const limited = await checkRateLimit({
      key: `admin:${user.id}:file-delete`,
      limit: 60,
      windowMs: rateWindows.tenMinutes,
      actorUserId: user.id,
      actorEmail: user.email,
      ...meta,
    });
    if (limited) return limited;
    const body = deleteSchema.parse(await request.json());
    const file = await deleteTaskFileWithConfirmation({
      fileId: params.id,
      actor: { id: user.id, email: user.email, role: user.role, ...meta },
      confirmText: body.confirmText,
      reason: body.reason,
    });
    return ok({ file });
  } catch (error) {
    if (error instanceof FileGovernanceError) {
      return fail(error.message, error.status, error.code);
    }
    return handleRouteError(error);
  }
}
