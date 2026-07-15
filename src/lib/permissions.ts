import { UserRole } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { fail } from "@/lib/response";

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) {
    return { user: null, response: fail("请先登录", 401, "UNAUTHORIZED") };
  }
  return { user, response: null };
}

export async function requireAdmin() {
  const { user, response } = await requireUser();
  if (response || !user) return { user: null, response };
  if (user.role !== UserRole.ADMIN) {
    return { user: null, response: fail("需要管理员权限", 403, "FORBIDDEN") };
  }
  return { user, response: null };
}
