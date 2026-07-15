import { AnnouncementStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";
import { handleRouteError, ok } from "@/lib/response";
import { announcementSchema } from "@/lib/validators";
import { getRequestMeta, writeAuditLog } from "@/lib/audit";
import { checkRateLimit, rateWindows } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { user, response } = await requireAdmin();
    if (response || !user) return response;
    const meta = getRequestMeta(request);
    const limited = await checkRateLimit({ key: `admin:${user.id}:announcements`, limit: 120, windowMs: rateWindows.tenMinutes, actorUserId: user.id, actorEmail: user.email, ...meta });
    if (limited) return limited;
    const announcements = await prisma.announcement.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    await writeAuditLog({ actorUserId: user.id, actorEmail: user.email, action: "ADMIN_VIEW_ANNOUNCEMENTS", ...meta });
    return ok({ announcements });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const { user, response } = await requireAdmin();
    if (response || !user) return response;
    const body = announcementSchema.parse(await request.json());
    const announcement = await prisma.announcement.create({
      data: {
        title: body.title,
        content: body.content,
        status: body.status as AnnouncementStatus,
        publishedAt: body.status === "PUBLISHED" ? new Date() : null,
      },
    });
    await writeAuditLog({ actorUserId: user.id, actorEmail: user.email, action: "ADMIN_CREATE_ANNOUNCEMENT", targetType: "Announcement", targetId: announcement.id, ...getRequestMeta(request) });
    return ok({ announcement }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}
