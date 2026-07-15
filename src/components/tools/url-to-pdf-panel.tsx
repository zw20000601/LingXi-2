"use client";

import { useState } from "react";
import { Download, Globe2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createIdempotencyKey } from "@/lib/idempotency-key";

type Result = {
  downloadUrl?: string;
  quota?: { remainingQuota: number };
};

const urlToPdfErrorMessages: Record<string, string> = {
  INVALID_URL: "请输入正确的网页地址",
  URL_TOO_LONG: "网页地址过长",
  UNSUPPORTED_PROTOCOL: "仅支持 HTTP 或 HTTPS 地址",
  CREDENTIALS_NOT_ALLOWED: "该地址不允许包含账号或密码",
  PORT_NOT_ALLOWED: "仅支持默认的 HTTP 或 HTTPS 端口",
  HOST_NOT_ALLOWED: "该地址不允许访问",
  PRIVATE_IP_NOT_ALLOWED: "该地址不允许访问",
  DNS_RESOLUTION_FAILED: "当前网页无法访问",
  CONVERSION_TIMEOUT: "网页转换超时，请稍后重试",
  CONVERSION_FAILED: "网页转换失败，请稍后重试",
  QUOTA_EXCEEDED: "可用额度不足",
  UNAUTHORIZED: "请先登录后再使用",
  RATE_LIMITED: "操作过于频繁，请稍后重试",
};

function getErrorMessage(payload: any) {
  const code = payload?.error?.code;
  if (typeof code === "string" && urlToPdfErrorMessages[code]) return urlToPdfErrorMessages[code];
  return "网页转换失败，请稍后重试";
}

export function UrlToPdfPanel() {
  const [url, setUrl] = useState("");
  const [orientation, setOrientation] = useState<"portrait" | "landscape">("portrait");
  const [printBackground, setPrintBackground] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);

  async function submit() {
    setError("");
    setResult(null);
    if (!url.trim()) {
      setError("请输入公开网页 URL");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/pdf/from-url", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": createIdempotencyKey("url_pdf"),
        },
        body: JSON.stringify({ url, orientation, printBackground }),
      });
      const payload = await response.json();
      if (!payload.ok) throw new Error(getErrorMessage(payload));
      setResult(payload.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "URL 转 PDF 失败，未生成文件");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="rounded-2xl border border-line bg-white p-5 shadow-soft">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
        <div>
          <div className="flex items-center gap-2">
            <Globe2 className="h-5 w-5 text-accent" />
            <h2 className="text-xl font-bold tracking-tight text-ink">URL 转 PDF</h2>
          </div>
          <p className="mt-2 text-sm leading-6 text-muted">
            仅支持公开 HTTP/HTTPS 网页。不会预览网页，不会携带 Cookie、Authorization 或自定义请求头。
          </p>
        </div>
        <span className="inline-flex w-fit items-center gap-2 rounded-full bg-accent-soft px-3 py-1 text-xs font-bold text-accent">
          <ShieldCheck className="h-4 w-4" />
          安全校验后转换
        </span>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_auto_auto] lg:items-center">
        <input
          className="h-11 min-w-0 rounded-lg border border-line bg-white px-3 text-sm text-ink outline-none transition placeholder:text-subtle focus:border-accent focus:ring-4 focus:ring-accent/10"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https://example.com/page"
          type="url"
        />
        <div className="grid grid-cols-2 rounded-lg border border-line bg-wash p-1 text-sm font-semibold">
          {(["portrait", "landscape"] as const).map((item) => (
            <button
              key={item}
              className={`rounded-md px-3 py-2 transition ${orientation === item ? "bg-white text-accent shadow-sm" : "text-muted hover:text-accent"}`}
              onClick={() => setOrientation(item)}
              type="button"
            >
              {item === "portrait" ? "纵向" : "横向"}
            </button>
          ))}
        </div>
        <label className="flex h-11 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm font-semibold text-muted">
          <input
            checked={printBackground}
            onChange={(event) => setPrintBackground(event.target.checked)}
            type="checkbox"
          />
          打印背景
        </label>
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-5 text-subtle">不支持内网地址、localhost、任意端口、登录页、远程 Header 或代理参数。</p>
        <Button onClick={submit} disabled={loading || !url.trim()}>
          {loading ? "转换中..." : "开始转换"}
        </Button>
      </div>

      {error ? (
        <div className="mt-4 rounded-lg border border-failure/20 bg-failure/10 px-3 py-3 text-sm font-medium text-failure">
          {error}
        </div>
      ) : null}

      {result ? (
        <div className="mt-4 rounded-lg border border-success/20 bg-success/10 px-3 py-3 text-sm font-medium text-success">
          <p>转换完成，剩余额度 {result.quota?.remainingQuota ?? "-"} 次。</p>
          {result.downloadUrl ? (
            <Button asChild className="mt-3" size="sm" variant="secondary">
              <a href={result.downloadUrl}>
                <Download className="h-4 w-4" />
                下载 PDF
              </a>
            </Button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
