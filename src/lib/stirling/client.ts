import { getStirlingConfig } from "@/lib/stirling/config";
import { StirlingError } from "@/lib/stirling/errors";

export async function stirlingFetch(path: string, init?: RequestInit) {
  const config = getStirlingConfig();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.timeoutMs);
  const headers = new Headers(init?.headers);
  headers.set("X-API-KEY", config.apiKey);

  try {
    const response = await fetch(`${config.baseUrl}${path}`, {
      ...init,
      headers,
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new StirlingError("Stirling PDF service returned an error", "STIRLING_REQUEST_FAILED", response.status);
    }
    return response;
  } catch (error) {
    if (error instanceof StirlingError) throw error;
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new StirlingError("Stirling PDF service timed out", "STIRLING_TIMEOUT");
    }
    throw new StirlingError("Stirling PDF service is unreachable", "STIRLING_UNREACHABLE");
  } finally {
    clearTimeout(timeout);
  }
}
