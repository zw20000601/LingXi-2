export class StirlingError extends Error {
  code: string;
  status?: number;

  constructor(message: string, code = "STIRLING_ERROR", status?: number) {
    super(message);
    this.name = "StirlingError";
    this.code = code;
    this.status = status;
  }
}

export function getSafeStirlingErrorMessage(error: unknown) {
  if (error instanceof StirlingError && error.code === "STIRLING_TIMEOUT") {
    return "PDF 处理服务响应超时，请稍后重试";
  }
  if (error instanceof StirlingError) {
    return "PDF 处理服务暂时不可用，请稍后重试";
  }
  if (error instanceof Error && /range|angle|watermark|opacity|页面|页码|角度|水印/i.test(error.message)) {
    return "PDF 处理参数不符合要求";
  }
  if (error instanceof Error && /file|format|type|mime|extension|文件|格式/i.test(error.message)) {
    return "PDF 处理失败：文件格式不支持";
  }
  return "PDF 处理失败，请稍后重试";
}
