import { describe, expect, it } from "vitest";
import { getSafeUrlPolicyMessage, parseAndNormalizePublicUrl, validatePublicUrl, UrlPolicyError } from "@/lib/security/url-policy";

const publicV4 = async () => [{ address: "93.184.216.34", family: 4 as const }];
const publicV6 = async () => [{ address: "2606:2800:220:1:248:1893:25c8:1946", family: 6 as const }];

describe("URL SSRF policy", () => {
  it("allows normalized public HTTP and HTTPS URLs", async () => {
    await expect(validatePublicUrl("https://example.com/path?q=1#hash", publicV4)).resolves.toMatchObject({
      normalizedUrl: "https://example.com/path?q=1",
      hostname: "example.com",
      logUrl: "https://example.com/path",
    });
    await expect(validatePublicUrl(" HTTP://Example.COM/a ", publicV6)).resolves.toMatchObject({
      normalizedUrl: "http://example.com/a",
    });
  });

  it("rejects invalid protocols, credentials, blocked hosts, and ports", async () => {
    const badInputs: unknown[] = [
      "",
      42,
      "x".repeat(2050),
      "not a url",
      "file:///etc/passwd",
      "ftp://example.com",
      "gopher://127.0.0.1",
      "data:text/html,test",
      "javascript:alert(1)",
      "https://user:password@example.com",
      "http://localhost",
      "http://localhost:3000",
      "http://host.docker.internal",
      "http://gotenberg",
      "http://postgres",
      "http://redis",
      "https://example.com:3000",
    ];

    for (const input of badInputs) {
      await expect(validatePublicUrl(input, publicV4)).rejects.toBeInstanceOf(UrlPolicyError);
    }
  });

  it("returns controlled Chinese messages for visible URL errors", async () => {
    await expect(validatePublicUrl("https://example.com:3000", publicV4)).rejects.toMatchObject({
      code: "PORT_NOT_ALLOWED",
      message: "仅支持默认的 HTTP 或 HTTPS 端口",
    });
    await expect(validatePublicUrl("ftp://example.com", publicV4)).rejects.toMatchObject({
      code: "UNSUPPORTED_PROTOCOL",
      message: "仅支持 HTTP 或 HTTPS 地址",
    });
    await expect(validatePublicUrl("https://user:password@example.com", publicV4)).rejects.toMatchObject({
      code: "CREDENTIALS_NOT_ALLOWED",
      message: "该地址不允许包含账号或密码",
    });
    await expect(validatePublicUrl("http://localhost", publicV4)).rejects.toMatchObject({
      code: "HOST_NOT_ALLOWED",
      message: "该地址不允许访问",
    });
  });

  it("rejects private and special IP literals", () => {
    const badIps = [
      "http://127.0.0.1",
      "http://127.1",
      "http://0.0.0.0",
      "http://10.0.0.1",
      "http://172.16.0.1",
      "http://192.168.1.1",
      "http://169.254.169.254",
      "http://[::1]",
      "http://[::ffff:127.0.0.1]",
    ];

    for (const input of badIps) {
      expect(() => parseAndNormalizePublicUrl(input)).toThrow(UrlPolicyError);
    }
  });

  it("rejects DNS failures, empty results, and any blocked DNS answer", async () => {
    await expect(validatePublicUrl("https://example.com", async () => [])).rejects.toMatchObject({ code: "DNS_RESOLUTION_FAILED", message: "当前网页无法访问" });
    await expect(validatePublicUrl("https://example.com", async () => { throw new Error("dns"); })).rejects.toMatchObject({ code: "DNS_RESOLUTION_FAILED", message: "当前网页无法访问" });
    await expect(validatePublicUrl("https://example.com", async () => [{ address: "192.168.1.9", family: 4 }])).rejects.toMatchObject({ code: "PRIVATE_IP_NOT_ALLOWED", message: "该地址不允许访问" });
    await expect(validatePublicUrl("https://example.com", async () => [{ address: "93.184.216.34", family: 4 }, { address: "10.0.0.2", family: 4 }])).rejects.toMatchObject({ code: "PRIVATE_IP_NOT_ALLOWED", message: "该地址不允许访问" });
    await expect(validatePublicUrl("https://example.com", async () => [{ address: "fc00::1", family: 6 }])).rejects.toMatchObject({ code: "PRIVATE_IP_NOT_ALLOWED", message: "该地址不允许访问" });
    await expect(validatePublicUrl("https://example.com", async () => [{ address: "::ffff:127.0.0.1", family: 6 }])).rejects.toMatchObject({ code: "PRIVATE_IP_NOT_ALLOWED", message: "该地址不允许访问" });
    await expect(validatePublicUrl("https://example.com", async () => [{ address: "169.254.169.254", family: 4 }])).rejects.toMatchObject({ code: "PRIVATE_IP_NOT_ALLOWED", message: "该地址不允许访问" });
  });

  it("maps legacy URL policy codes to safe Chinese messages", () => {
    expect(getSafeUrlPolicyMessage(new UrlPolicyError("Only default HTTP/HTTPS ports are allowed", "URL_PORT_BLOCKED"))).toBe("仅支持默认的 HTTP 或 HTTPS 端口");
    expect(getSafeUrlPolicyMessage(new UrlPolicyError("This address is not allowed", "URL_DNS_BLOCKED"))).toBe("该地址不允许访问");
  });
});
