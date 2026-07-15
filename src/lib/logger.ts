type LogLevel = "INFO" | "WARN" | "ERROR";

const sensitiveKey = /password|token|cookie|session|authorization|api.?key|database.?url|gotenberg.?url/i;

function sanitize(value: unknown, depth = 0): unknown {
  if (depth > 3) return "[truncated]";
  if (Array.isArray(value)) return value.slice(0, 20).map((item) => sanitize(item, depth + 1));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([key, item]) => [key, sensitiveKey.test(key) ? "[redacted]" : sanitize(item, depth + 1)]));
  }
  if (typeof value === "string") {
    return value
      .replace(/https?:\/\/[^\s)]+/g, "[url]")
      .replace(/[A-Za-z]:\\[^\s)]+/g, "[path]")
      .replace(/\/(?:var|home|usr|opt|srv|app|tmp|www)\/[^\s)]+/g, "[path]");
  }
  return value;
}

export function getRequestId(request: Request) {
  const supplied = request.headers.get("x-request-id")?.trim();
  if (supplied && /^[A-Za-z0-9_-]{8,80}$/.test(supplied)) return supplied;
  return crypto.randomUUID();
}

export function logEvent(level: LogLevel, event: string, context: Record<string, unknown> = {}) {
  const sanitized = sanitize(context);
  const safeContext = sanitized && typeof sanitized === "object" && !Array.isArray(sanitized) ? sanitized as Record<string, unknown> : {};
  const entry = { level, event, at: new Date().toISOString(), ...safeContext };
  if (level === "ERROR") console.error(JSON.stringify(entry));
  else if (level === "WARN") console.warn(JSON.stringify(entry));
  else console.info(JSON.stringify(entry));
}
