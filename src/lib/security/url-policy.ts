import dns from "dns/promises";
import net from "net";
import { isBlockedIpAddress } from "@/lib/security/ip-range";

export const urlPolicyMessages = {
  INVALID_URL: "请输入正确的网页地址",
  URL_TOO_LONG: "网页地址过长",
  UNSUPPORTED_PROTOCOL: "仅支持 HTTP 或 HTTPS 地址",
  CREDENTIALS_NOT_ALLOWED: "该地址不允许包含账号或密码",
  PORT_NOT_ALLOWED: "仅支持默认的 HTTP 或 HTTPS 端口",
  HOST_NOT_ALLOWED: "该地址不允许访问",
  PRIVATE_IP_NOT_ALLOWED: "该地址不允许访问",
  DNS_RESOLUTION_FAILED: "当前网页无法访问",
} as const;

export type UrlPolicyCode = keyof typeof urlPolicyMessages;

const legacyCodeMap: Record<string, UrlPolicyCode> = {
  URL_HOST_REQUIRED: "INVALID_URL",
  URL_INVALID_TYPE: "INVALID_URL",
  URL_EMPTY: "INVALID_URL",
  URL_PARSE_FAILED: "INVALID_URL",
  URL_PROTOCOL_BLOCKED: "UNSUPPORTED_PROTOCOL",
  URL_CREDENTIALS_BLOCKED: "CREDENTIALS_NOT_ALLOWED",
  URL_PORT_BLOCKED: "PORT_NOT_ALLOWED",
  URL_HOST_BLOCKED: "HOST_NOT_ALLOWED",
  URL_IP_BLOCKED: "PRIVATE_IP_NOT_ALLOWED",
  URL_DNS_BLOCKED: "PRIVATE_IP_NOT_ALLOWED",
  URL_DNS_FAILED: "DNS_RESOLUTION_FAILED",
  URL_DNS_EMPTY: "DNS_RESOLUTION_FAILED",
};

export function normalizeUrlPolicyCode(code: string): UrlPolicyCode {
  if (code in urlPolicyMessages) return code as UrlPolicyCode;
  return legacyCodeMap[code] ?? "INVALID_URL";
}

export function getUrlPolicyMessageByCode(code: string) {
  return urlPolicyMessages[normalizeUrlPolicyCode(code)];
}

export class UrlPolicyError extends Error {
  code: UrlPolicyCode;

  constructor(message: string, code: string = "HOST_NOT_ALLOWED") {
    const normalizedCode = normalizeUrlPolicyCode(code);
    super(getUrlPolicyMessageByCode(normalizedCode));
    this.name = "UrlPolicyError";
    this.code = normalizedCode;
  }
}

export type DnsLookupResult = { address: string; family: 4 | 6 };
export type DnsLookup = (hostname: string) => Promise<DnsLookupResult[]>;

export type SafeUrlResult = {
  normalizedUrl: string;
  hostname: string;
  logUrl: string;
};

const maxUrlLength = 2048;
const blockedHostnames = new Set([
  "host.docker.internal",
  "gateway.docker.internal",
  "gotenberg",
  "postgres",
  "database",
  "db",
  "redis",
]);

function stripBrackets(hostname: string) {
  return hostname.replace(/^\[/, "").replace(/\]$/, "");
}

function normalizeHostname(hostname: string) {
  return stripBrackets(hostname).toLowerCase().replace(/\.$/, "");
}

function assertAllowedHostname(hostname: string) {
  const normalized = normalizeHostname(hostname);
  if (!normalized) throw new UrlPolicyError("请输入正确的网页地址", "INVALID_URL");
  if (normalized === "localhost" || normalized.endsWith(".localhost")) {
    throw new UrlPolicyError("该地址不允许访问", "HOST_NOT_ALLOWED");
  }
  if (blockedHostnames.has(normalized)) {
    throw new UrlPolicyError("该地址不允许访问", "HOST_NOT_ALLOWED");
  }
}

function assertAllowedPort(url: URL) {
  if (url.port && url.port !== "80" && url.port !== "443") {
    throw new UrlPolicyError("仅支持默认的 HTTP 或 HTTPS 端口", "PORT_NOT_ALLOWED");
  }
}

export function parseAndNormalizePublicUrl(input: unknown) {
  if (typeof input !== "string") throw new UrlPolicyError("请输入正确的网页地址", "INVALID_URL");
  const value = input.trim();
  if (!value) throw new UrlPolicyError("请输入正确的网页地址", "INVALID_URL");
  if (value.length > maxUrlLength) throw new UrlPolicyError("网页地址过长", "URL_TOO_LONG");

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new UrlPolicyError("请输入正确的网页地址", "INVALID_URL");
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new UrlPolicyError("仅支持 HTTP 或 HTTPS 地址", "UNSUPPORTED_PROTOCOL");
  }
  if (url.username || url.password) {
    throw new UrlPolicyError("该地址不允许包含账号或密码", "CREDENTIALS_NOT_ALLOWED");
  }
  assertAllowedHostname(url.hostname);
  assertAllowedPort(url);

  const literalIp = stripBrackets(url.hostname);
  if (net.isIP(literalIp) && isBlockedIpAddress(literalIp)) {
    throw new UrlPolicyError("该地址不允许访问", "PRIVATE_IP_NOT_ALLOWED");
  }

  url.hash = "";
  return {
    normalizedUrl: url.toString(),
    hostname: normalizeHostname(url.hostname),
    logUrl: `${url.origin}${url.pathname}`,
  };
}

async function defaultLookup(hostname: string) {
  const results = await dns.lookup(hostname, { all: true, verbatim: true });
  return results.map((item) => ({ address: item.address, family: item.family as 4 | 6 }));
}

export async function validatePublicUrl(input: unknown, lookup: DnsLookup = defaultLookup): Promise<SafeUrlResult> {
  const parsed = parseAndNormalizePublicUrl(input);

  if (!net.isIP(stripBrackets(parsed.hostname))) {
    let results: DnsLookupResult[];
    try {
      results = await lookup(parsed.hostname);
    } catch {
      throw new UrlPolicyError("当前网页无法访问", "DNS_RESOLUTION_FAILED");
    }
    if (!results.length) {
      throw new UrlPolicyError("当前网页无法访问", "DNS_RESOLUTION_FAILED");
    }
    if (results.some((result) => isBlockedIpAddress(result.address))) {
      throw new UrlPolicyError("该地址不允许访问", "PRIVATE_IP_NOT_ALLOWED");
    }
  }

  return parsed;
}

export function getSafeUrlPolicyMessage(error: unknown) {
  if (error instanceof UrlPolicyError) return getUrlPolicyMessageByCode(error.code);
  return "网页转换失败，请稍后重试";
}
