import { z } from "zod";
import { getRequestMeta } from "@/lib/audit";
import { clearTaskFileReview, FileGovernanceError, markTaskFileForReview } from "@/lib/admin/file-governance";
import { requireAdmin } from "@/lib/permissions";
import { checkRateLimit, rateWindows } from "@/lib/rate-limit";
import { fail, handleRouteError, ok } from "@/lib/response";

export const dynamic = "force-dynamic";

const reviewSchema = z.object({
  reason: z.string().max(240).optional(),
});

function handleGovernanceError(error: unknown) {
  if (error instanceof FileGovernanceError) {
    return fail(error.message, error.status, error.code);
  }
  return handleRouteError(error);
}

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  try {
    const { user, response } = await requireAdmin();
    if (response || !user) return response;
    const meta = getRequestMeta(request);
    const limited = await checkRateLimit({
      key: `admin:${user.id}:file-review`,
      limit: 120,
      windowMs: rateWindows.tenMinutes,
      actorUserId: user.id,
      actorEmail: user.email,
      ...meta,
    });
    if (limited) return limited;
    const body = reviewSchema.parse(await request.json().catch(() => ({})));
    const file = await markTaskFileForReview(params.id, { id: user.id, email: user.email, role: user.role, ...meta }, body.reason);
    return ok({ file });
  } catch (error) {
    return handleGovernanceError(error);
  }
}

export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  try {
    const { user, response } = await requireAdmin();
    if (response || !user) return response;
    const meta = getRequestMeta(request);
    const limited = await checkRateLimit({
      key: `admin:${user.id}:file-review-clear`,
      limit: 120,
      windowMs: rateWindows.tenMinutes,
      actorUserId: user.id,
      actorEmail: user.email,
      ...meta,
    });
    if (limited) return limited;
    const file = await clearTaskFileReview(params.id, { id: user.id, email: user.email, role: user.role, ...meta });
    return ok({ file });
  } catch (error) {
    return handleGovernanceError(error);
  }
}
