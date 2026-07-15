import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/permissions";
import { handleRouteError, ok } from "@/lib/response";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { user, response } = await requireUser();
    if (response || !user) return response;
    const records = await prisma.usageRecord.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 20,
    });
    return ok({ records });
  } catch (error) {
    return handleRouteError(error);
  }
}
