import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/permissions";
import { fail, handleRouteError } from "@/lib/response";
import { readStorageFile } from "@/lib/pdf/storage";
import { getRequestMeta, writeAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: { id: string } }) {
  try {
    const { user, response } = await requireUser();
    if (response || !user) return response;
    const task = await prisma.toolTask.findUnique({
      where: { id: params.id },
      include: { files: { where: { kind: "OUTPUT" }, orderBy: { createdAt: "desc" }, take: 1 } },
    });
    if (!task) return fail("任务不存在", 404, "TASK_NOT_FOUND");
    if (task.deletedAt) return fail("任务记录已隐藏，无法下载", 410, "TASK_DELETED");
    if (task.userId !== user.id && user.role !== UserRole.ADMIN) {
      await writeAuditLog({ actorUserId: user.id, actorEmail: user.email, action: "PDF_DOWNLOAD_FORBIDDEN", targetType: "ToolTask", targetId: task.id, ...getRequestMeta(request) });
      return fail("无权下载该任务结果", 403, "FORBIDDEN");
    }
    if (task.status !== "SUCCESS") return fail("任务尚未成功，不能下载", 400, "TASK_NOT_SUCCESS");
    const output = task.files[0];
    if (!output) return fail("任务结果文件不存在", 404, "OUTPUT_NOT_FOUND");
    if (output.governanceStatus === "DELETED") {
      await writeAuditLog({
        actorUserId: user.id,
        actorEmail: user.email,
        action: "TASK_FILE_DOWNLOAD_BLOCKED_DELETED",
        targetType: "ToolTaskFile",
        targetId: output.id,
        ...getRequestMeta(request),
      });
      return fail("文件已被管理员清理，无法下载", 410, "FILE_DELETED");
    }
    let bytes: Uint8Array;
    try {
      const file = await readStorageFile(output.path);
      bytes = file.bytes;
    } catch (error) {
      if (error instanceof Error && error.message === "INVALID_STORAGE_PATH") {
        await writeAuditLog({ actorUserId: user.id, actorEmail: user.email, action: "PDF_DOWNLOAD_FORBIDDEN", targetType: "ToolTask", targetId: task.id, ...getRequestMeta(request), metadata: { reason: "INVALID_STORAGE_PATH" } });
        return fail("任务结果路径不安全", 400, "INVALID_STORAGE_PATH");
      }
      return fail("任务结果文件不存在", 404, "OUTPUT_FILE_NOT_FOUND");
    }
    await writeAuditLog({ actorUserId: user.id, actorEmail: user.email, action: "PDF_DOWNLOAD_SUCCESS", targetType: "ToolTask", targetId: task.id, ...getRequestMeta(request) });
    return new Response(Buffer.from(bytes), {
      headers: {
        "Content-Type": output.mimeType,
        "Content-Disposition": `attachment; filename="${encodeURIComponent(output.safeName)}"`,
      },
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
