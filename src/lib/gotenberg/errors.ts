export class GotenbergError extends Error {
  code: string;
  status?: number;

  constructor(message: string, code = "GOTENBERG_ERROR", status?: number) {
    super(message);
    this.name = "GotenbergError";
    this.code = code;
    this.status = status;
  }
}

export function getSafeGotenbergErrorMessage(error: unknown) {
  if (error instanceof GotenbergError && error.code === "GOTENBERG_TIMEOUT") return "转换服务响应超时，请稍后重试";
  if (error instanceof GotenbergError) return "转换服务暂时不可用，请稍后重试";
  if (error instanceof Error && /format|type|mime|extension|文件|格式/i.test(error.message)) return "转换失败：文件格式不支持";
  return "转换失败，请稍后重试";
}
