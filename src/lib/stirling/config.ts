import { StirlingError } from "@/lib/stirling/errors";

const defaultTimeoutMs = 60000;

export type StirlingConfig = {
  baseUrl: string;
  timeoutMs: number;
  apiKey: string;
};

export function getStirlingConfig(): StirlingConfig {
  const rawUrl = process.env.STIRLING_PDF_URL?.trim();
  const apiKey = process.env.STIRLING_PDF_API_KEY?.trim();
  const timeoutMs = Number(process.env.STIRLING_PDF_TIMEOUT_MS ?? defaultTimeoutMs);

  if (!rawUrl) throw new StirlingError("Stirling PDF service URL is not configured", "STIRLING_URL_MISSING");
  if (!apiKey) throw new StirlingError("Stirling PDF API key is not configured", "STIRLING_API_KEY_MISSING");
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1000 || timeoutMs > 300000) {
    throw new StirlingError("Stirling PDF timeout configuration is invalid", "STIRLING_TIMEOUT_INVALID");
  }

  return {
    baseUrl: rawUrl.replace(/\/+$/, ""),
    timeoutMs,
    apiKey,
  };
}
