import { getCurrentUser, toSafeUser } from "@/lib/auth";
import { fail, handleRouteError, ok } from "@/lib/response";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return fail("请先登录", 401, "UNAUTHORIZED");
    return ok({ user: toSafeUser(user) });
  } catch (error) {
    return handleRouteError(error);
  }
}
