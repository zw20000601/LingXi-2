"use client";

import Link from "next/link";
import { useState } from "react";
import { Download, FileText, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createIdempotencyKey } from "@/lib/idempotency-key";

type PdfResult = {
  task: { id: string; status: string; errorMessage?: string | null };
  downloadUrl?: string;
  quota?: { remainingQuota: number };
};

async function submitPdf(endpoint: string, formData: FormData) {
  const response = await fetch(endpoint, {
    method: "POST",
    credentials: "same-origin",
    headers: { "Idempotency-Key": createIdempotencyKey("pdf") },
    body: formData,
  });
  const payload = await response.json();
  if (!payload.ok) {
    throw new Error(payload.error?.message ?? "PDF 处理失败");
  }
  return payload.data as PdfResult;
}

function ResultBox({ error, result }: { error: string; result: PdfResult | null }) {
  if (error) {
    return (
      <div className="mt-4 rounded-lg border border-failure/20 bg-failure/10 px-3 py-3 text-sm font-medium text-failure">
        {error}
        {error.includes("登录") ? <Link href="/login" className="ml-2 font-semibold underline">去登录</Link> : null}
        {error.includes("额度") || error.includes("次数") ? <Link href="/dashboard" className="ml-2 font-semibold underline">去个人中心</Link> : null}
      </div>
    );
  }
  if (!result) return null;
  return (
    <div className="mt-4 rounded-lg border border-success/20 bg-success/10 px-3 py-3 text-sm font-medium text-success">
      <p>处理成功，剩余 {result.quota?.remainingQuota ?? "-"} 次。</p>
      {result.downloadUrl ? (
        <Button asChild className="mt-3" size="sm" variant="secondary">
          <a href={result.downloadUrl}>
            <Download className="h-4 w-4" />
            下载结果
          </a>
        </Button>
      ) : null}
    </div>
  );
}

export function PdfToolsPanel() {
  const [mode, setMode] = useState<"merge" | "split" | "extract" | "delete" | "compress" | "rotate" | "watermark">("merge");
  const [mergeFiles, setMergeFiles] = useState<File[]>([]);
  const [splitFile, setSplitFile] = useState<File | null>(null);
  const [range, setRange] = useState("1-1");
  const [angle, setAngle] = useState<"90" | "180" | "270">("90");
  const [watermarkText, setWatermarkText] = useState("");
  const [opacity, setOpacity] = useState("0.35");
  const [position, setPosition] = useState("CENTER");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<PdfResult | null>(null);

  function resetState() {
    setError("");
    setResult(null);
  }

  async function merge() {
    resetState();
    setLoading(true);
    try {
      const formData = new FormData();
      mergeFiles.forEach((file) => formData.append("files", file));
      const data = await submitPdf("/api/pdf/merge", formData);
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "PDF 合并失败");
    } finally {
      setLoading(false);
    }
  }

  async function processPages() {
    resetState();
    setLoading(true);
    try {
      if (!splitFile) throw new Error("请选择 PDF 文件");
      const formData = new FormData();
      formData.append("file", splitFile);
      formData.append("mode", "range");
      formData.append("range", range);
      formData.append("operation", mode);
      const data = await submitPdf("/api/pdf/split", formData);
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "PDF 页面处理失败");
    } finally {
      setLoading(false);
    }
  }

  async function processAdvanced() {
    resetState();
    setLoading(true);
    try {
      if (!splitFile) throw new Error("请选择 PDF 文件");
      const formData = new FormData();
      formData.append("file", splitFile);
      formData.append("operation", mode);
      if (mode === "rotate") {
        formData.append("angle", angle);
        if (range.trim()) formData.append("range", range.trim());
      }
      if (mode === "watermark") {
        formData.append("text", watermarkText);
        formData.append("opacity", opacity);
        formData.append("position", position);
      }
      const data = await submitPdf("/api/pdf/advanced", formData);
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "PDF 处理失败，请稍后重试");
    } finally {
      setLoading(false);
    }
  }

  const pageMode = mode === "split" || mode === "extract" || mode === "delete";
  const advancedMode = mode === "compress" || mode === "rotate" || mode === "watermark";
  const pageModeLabel = mode === "split" ? "PDF 拆分" : mode === "extract" ? "页面提取" : "删除页面";
  const pageButtonLabel = mode === "split" ? "开始拆分" : mode === "extract" ? "提取页面" : "删除指定页";

  return (
    <section className="mt-6 rounded-2xl border border-line bg-white p-5 shadow-soft">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-ink">真实 PDF 工具</h2>
          <p className="mt-1 text-sm leading-6 text-muted">合并、拆分、页面提取与删除页使用本地安全存储，通过受保护下载接口返回结果。</p>
        </div>
        <div className="grid grid-cols-2 rounded-lg border border-line bg-wash p-1 text-sm font-semibold sm:grid-cols-4 xl:grid-cols-7">
          <button className={`rounded-md px-4 py-2 transition ${mode === "merge" ? "bg-white text-accent shadow-sm" : "text-muted hover:text-accent"}`} onClick={() => { setMode("merge"); resetState(); }}>PDF 合并</button>
          <button className={`rounded-md px-4 py-2 transition ${mode === "split" ? "bg-white text-accent shadow-sm" : "text-muted hover:text-accent"}`} onClick={() => { setMode("split"); resetState(); }}>PDF 拆分</button>
          <button className={`rounded-md px-4 py-2 transition ${mode === "extract" ? "bg-white text-accent shadow-sm" : "text-muted hover:text-accent"}`} onClick={() => { setMode("extract"); resetState(); }}>页面提取</button>
          <button className={`rounded-md px-4 py-2 transition ${mode === "delete" ? "bg-white text-accent shadow-sm" : "text-muted hover:text-accent"}`} onClick={() => { setMode("delete"); resetState(); }}>删除页面</button>
          <button className={`rounded-md px-4 py-2 transition ${mode === "compress" ? "bg-white text-accent shadow-sm" : "text-muted hover:text-accent"}`} onClick={() => { setMode("compress"); resetState(); }}>PDF 压缩</button>
          <button className={`rounded-md px-4 py-2 transition ${mode === "rotate" ? "bg-white text-accent shadow-sm" : "text-muted hover:text-accent"}`} onClick={() => { setMode("rotate"); resetState(); }}>PDF 旋转</button>
          <button className={`rounded-md px-4 py-2 transition ${mode === "watermark" ? "bg-white text-accent shadow-sm" : "text-muted hover:text-accent"}`} onClick={() => { setMode("watermark"); resetState(); }}>PDF 水印</button>
        </div>
      </div>

      {mode === "merge" ? (
        <div className="mt-5">
          <label className="focus-ring inline-flex h-11 cursor-pointer items-center justify-center rounded-lg border border-accent/60 bg-white px-4 text-sm font-semibold text-accent transition hover:bg-accent-soft">
            选择多个 PDF
            <input
              className="sr-only"
              type="file"
              accept="application/pdf,.pdf"
              multiple
              onChange={(event) => {
                setMergeFiles(Array.from(event.target.files ?? []));
                resetState();
              }}
            />
          </label>
          <div className="mt-4 grid gap-2">
            {mergeFiles.map((file, index) => (
              <div key={`${file.name}-${index}`} className="flex items-center justify-between rounded-lg border border-line bg-wash px-3 py-2 text-sm">
                <span className="flex min-w-0 items-center gap-2">
                  <FileText className="h-4 w-4 shrink-0 text-accent" />
                  <span className="truncate">{index + 1}. {file.name}</span>
                </span>
                <button
                  className="rounded-md p-1 text-subtle hover:bg-white hover:text-ink"
                  onClick={() => setMergeFiles((files) => files.filter((_, fileIndex) => fileIndex !== index))}
                  aria-label="移除文件"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
            {!mergeFiles.length ? <p className="text-sm text-subtle">至少选择 2 个 PDF。</p> : null}
          </div>
          <Button className="mt-4" onClick={merge} disabled={loading || mergeFiles.length < 2}>
            {loading ? "合并中..." : "开始合并"}
          </Button>
        </div>
      ) : pageMode ? (
        <div className="mt-5 grid gap-4 md:grid-cols-[1fr_220px_auto]">
          <label className="focus-ring inline-flex h-11 cursor-pointer items-center justify-center rounded-lg border border-accent/60 bg-white px-4 text-sm font-semibold text-accent transition hover:bg-accent-soft">
            {splitFile ? splitFile.name : "选择一个 PDF"}
            <input
              className="sr-only"
              type="file"
              accept="application/pdf,.pdf"
              onChange={(event) => {
                setSplitFile(event.target.files?.[0] ?? null);
                resetState();
              }}
            />
          </label>
          <Input value={range} onChange={(event) => setRange(event.target.value)} placeholder={mode === "delete" ? "要删除的页码，如 3,5,8" : "页码范围，如 1-3 或 1,3,5"} />
          <Button onClick={processPages} disabled={loading || !splitFile}>{loading ? `${pageModeLabel}中...` : pageButtonLabel}</Button>
        </div>
      ) : advancedMode ? (
        <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
          <label className="focus-ring inline-flex h-11 cursor-pointer items-center justify-center rounded-lg border border-accent/60 bg-white px-4 text-sm font-semibold text-accent transition hover:bg-accent-soft">
            {splitFile ? splitFile.name : "选择一个 PDF"}
            <input className="sr-only" type="file" accept="application/pdf,.pdf" onChange={(event) => { setSplitFile(event.target.files?.[0] ?? null); resetState(); }} />
          </label>
          {mode === "rotate" ? (
            <div className="grid grid-cols-2 gap-2">
              <select className="h-11 rounded-lg border border-line bg-white px-3 text-sm" value={angle} onChange={(event) => setAngle(event.target.value as "90" | "180" | "270")}> 
                <option value="90">顺时针 90°</option><option value="180">顺时针 180°</option><option value="270">顺时针 270°</option>
              </select>
              <Input value={range} onChange={(event) => setRange(event.target.value)} placeholder="可选页码，如 1-3,5" />
            </div>
          ) : mode === "watermark" ? (
            <div className="grid grid-cols-3 gap-2">
              <Input value={watermarkText} maxLength={100} onChange={(event) => setWatermarkText(event.target.value)} placeholder="水印文字，最多 100 字" />
              <Input value={opacity} inputMode="decimal" onChange={(event) => setOpacity(event.target.value)} placeholder="透明度" />
              <select className="h-11 rounded-lg border border-line bg-white px-3 text-sm" value={position} onChange={(event) => setPosition(event.target.value)}>
                <option value="TOP_LEFT">左上</option><option value="TOP_CENTER">顶部居中</option><option value="TOP_RIGHT">右上</option><option value="CENTER">居中</option><option value="BOTTOM_LEFT">左下</option><option value="BOTTOM_CENTER">底部居中</option><option value="BOTTOM_RIGHT">右下</option>
              </select>
            </div>
          ) : <p className="flex items-center text-sm text-muted">压缩会生成新的 PDF，保留原始上传文件。</p>}
          <Button onClick={processAdvanced} disabled={loading || !splitFile || (mode === "watermark" && !watermarkText.trim())}>{loading ? "处理中..." : mode === "compress" ? "开始压缩" : mode === "rotate" ? "开始旋转" : "添加水印"}</Button>
        </div>
      ) : null}

      {pageMode ? <p className="mt-3 text-xs text-muted">{mode === "delete" ? "将保留未选择的页面；不允许删除全部页面。" : "支持单页、多页和页面范围，例如 1-3、1,3,5。"}</p> : null}
      {advancedMode ? <p className="mt-3 text-xs text-muted">{mode === "rotate" ? "页码留空时将旋转全部页面；仅支持 90、180、270 度。" : mode === "watermark" ? "仅支持文字水印，透明度范围为 0.1 到 1。" : "压缩结果会通过受保护下载链接提供。"}</p> : null}

      <ResultBox error={error} result={result} />
    </section>
  );
}
