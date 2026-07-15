import { getGotenbergConfig, getGotenbergHealthConfig } from "@/lib/gotenberg/config";
import { GotenbergError } from "@/lib/gotenberg/errors";

export async function gotenbergFetch(path: string, init?: RequestInit) {
  const config = getGotenbergConfig();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.timeoutMs);

  try {
    const response = await fetch(`${config.baseUrl}${path}`, {
      ...init,
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new GotenbergError("Gotenberg PDF service returned an error", "GOTENBERG_REQUEST_FAILED", response.status);
    }
    return response;
  } catch (error) {
    if (error instanceof GotenbergError) throw error;
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new GotenbergError("Gotenberg PDF service timed out", "GOTENBERG_TIMEOUT");
    }
    throw new GotenbergError("Gotenberg PDF service is unreachable", "GOTENBERG_UNREACHABLE");
  } finally {
    clearTimeout(timeout);
  }
}

export async function checkGotenbergHealth() {
  const startedAt = Date.now();
  const { config, error } = getGotenbergHealthConfig();
  if (!config) {
    return {
      enabled: error?.code !== "GOTENBERG_DISABLED",
      reachable: false,
      status: error?.code ?? "GOTENBERG_CONFIG_INVALID",
      latencyMs: Date.now() - startedAt,
    };
  }

  try {
    const response = await gotenbergFetch("/health", { method: "GET" });
    return {
      enabled: true,
      reachable: true,
      status: String(response.status),
      latencyMs: Date.now() - startedAt,
    };
  } catch (healthError) {
    return {
      enabled: true,
      reachable: false,
      status: healthError instanceof GotenbergError ? healthError.code : "GOTENBERG_UNREACHABLE",
      latencyMs: Date.now() - startedAt,
    };
  }
}
