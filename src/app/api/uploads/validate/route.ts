import { requireUser } from "@/lib/permissions";
import { fail, handleRouteError, ok } from "@/lib/response";
import { getRequestMeta, writeAuditLog } from "@/lib/audit";
import { validateUploadMetadata } from "@/lib/upload-security";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const meta = getRequestMeta(request);
  try {
    const { user, response } = await requireUser();
    if (response || !user) return response;
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) return fail("请选择要校验的文件", 400, "FILE_REQUIRED");

    const validation = validateUploadMetadata({ name: file.name, size: file.size, type: file.type });
    const extension = validation.extension;
    const reject = async (message: string, code: string) => {
      await writeAuditLog({ actorUserId: user.id, actorEmail: user.email, action: "UPLOAD_REJECTED", ...meta, metadata: { reason: code, extension, mimeType: file.type, size: file.size } });
      return fail(message, 400, code);
    };

    if (!validation.ok) return reject(validation.message, validation.code);

    await writeAuditLog({ actorUserId: user.id, actorEmail: user.email, action: "UPLOAD_VALIDATED", ...meta, metadata: { extension, mimeType: file.type, size: file.size } });
    return ok({
      file: {
        originalName: file.name,
        safeName: validation.safeName,
        size: file.size,
        mimeType: file.type || "application/octet-stream",
        extension,
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
