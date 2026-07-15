import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { logEvent } from "@/lib/logger";

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json({ ok: true, success: true, data }, init);
}

export function fail(message: string, status = 400, code = "BAD_REQUEST") {
  return NextResponse.json({ ok: false, success: false, error: { code, message }, code, message }, { status });
}

export const successResponse = ok;
export const badRequest = (message: string, code = "BAD_REQUEST") => fail(message, 400, code);
export const unauthorized = (message = "请先登录") => fail(message, 401, "UNAUTHORIZED");
export const forbidden = (message = "需要管理员权限") => fail(message, 403, "FORBIDDEN");
export const tooManyRequests = (message = "请求过于频繁，请稍后再试") => fail(message, 429, "RATE_LIMITED");
export const serverError = (message = "服务器暂时不可用") => fail(message, 500, "INTERNAL_ERROR");

export function validationFail(error: ZodError) {
  const message = error.issues[0]?.message ?? "输入不合法";
  return fail(message, 422, "VALIDATION_ERROR");
}

export function handleRouteError(error: unknown) {
  if (error instanceof ZodError) {
    return validationFail(error);
  }
  logEvent("ERROR", "api.request_failed", {
    code: "INTERNAL_ERROR",
    errorName: error instanceof Error ? error.name : "UnknownError",
  });
  return serverError();
}
