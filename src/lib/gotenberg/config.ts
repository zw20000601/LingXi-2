import { GotenbergError } from "@/lib/gotenberg/errors";

const defaultTimeoutMs = 60000;

export type GotenbergConfig = {
  enabled: boolean;
  baseUrl: string;
  timeoutMs: number;
};

export function getGotenbergConfig(): GotenbergConfig {
  const enabled = process.env.GOTENBERG_ENABLED !== "false";
  const rawUrl = process.env.GOTENBERG_URL?.trim();
  const timeout = Number(process.env.GOTENBERG_TIMEOUT_MS ?? defaultTimeoutMs);

  if (!enabled) throw new GotenbergError("Gotenberg service is disabled", "GOTENBERG_DISABLED");
  if (!rawUrl) throw new GotenbergError("Gotenberg service URL is not configured", "GOTENBERG_URL_MISSING");
  if (!Number.isInteger(timeout) || timeout < 1000 || timeout > 300000) {
    throw new GotenbergError("Gotenberg timeout configuration is invalid", "GOTENBERG_TIMEOUT_INVALID");
  }

  return {
    enabled,
    baseUrl: rawUrl.replace(/\/+$/, ""),
    timeoutMs: timeout,
  };
}

export function getGotenbergHealthConfig() {
  try {
    const config = getGotenbergConfig();
    return { config, error: null as GotenbergError | null };
  } catch (error) {
    return { config: null, error: error instanceof GotenbergError ? error : new GotenbergError("Gotenberg configuration is invalid") };
  }
}
