import { tooManyRequests } from "@/lib/response";
import { writeAuditLog } from "@/lib/audit";

type RateLimitRule = {
  limit: number;
  windowMs: number;
  key: string;
  actorUserId?: string;
  actorEmail?: string;
  ip?: string;
  userAgent?: string;
};

const buckets = new Map<string, { count: number; resetAt: number }>();

export async function checkRateLimit(rule: RateLimitRule) {
  const now = Date.now();
  const current = buckets.get(rule.key);
  const bucket = !current || current.resetAt <= now ? { count: 0, resetAt: now + rule.windowMs } : current;
  bucket.count += 1;
  buckets.set(rule.key, bucket);

  if (bucket.count > rule.limit) {
    await writeAuditLog({
      actorUserId: rule.actorUserId,
      actorEmail: rule.actorEmail,
      action: "RATE_LIMIT_BLOCKED",
      ip: rule.ip,
      userAgent: rule.userAgent,
      metadata: { key: rule.key, limit: rule.limit, windowMs: rule.windowMs },
    });
    return tooManyRequests();
  }

  return null;
}

export const rateWindows = {
  tenMinutes: 10 * 60 * 1000,
};
