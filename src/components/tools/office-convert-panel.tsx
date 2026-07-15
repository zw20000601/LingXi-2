"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Download, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createIdempotencyKey } from "@/lib/idempotency-key";

type ConversionType =
  | "word-to-pdf"
  | "excel-to-pdf"
  | "ppt-to-pdf"
  | "html-to-pdf"
  | "markdown-to-pdf"
  | "image-to-pdf";

type ConvertResult = {
  task: { id: string; status: string; errorMessage?: string | null };
  downloadUrl?: string;
  quota?: { remainingQuota: number };
};

const imageAccept = "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp";

const options: Array<{
  type: ConversionType;
  label: string;
  hint: string;
  accept: string;
}> = [
  { type: "word-to-pdf", label: "Word 转 PDF", hint: "支持 .doc / .docx", accept: ".doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
  { type: "excel-to-pdf", label: "Excel 转 PDF", hint: "支持 .xls / .xlsx", accept: ".xls,.xlsx,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
  { type: "ppt-to-pdf", label: "PPT 转 PDF", hint: "支持 .ppt / .pptx", accept: ".ppt,.pptx,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation" },
  { type: "html-to-pdf", label: "HTML 转 PDF", hint: "仅上传 .html / .htm，不支持 URL", accept: ".html,.htm,text/html" },
  { type: "markdown-to-pdf", label: "Markdown 转 PDF", hint: "支持 .md / .markdown", accept: ".md,.markdown,text/markdown,text/plain" },
  { type: "image-to-pdf", label: "图片转 PDF", hint: "支持 jpg / png / webp，可多选", accept: imageAccept },
];

function ResultBox({ error, result }: { error: string; result: ConvertResult | null }) {
  if (error) {
    return (
      <div className="mt-4 rounded-lg border border-failure/20 bg-failure/10 px-3 py-3 text-sm font-medium text-failure">
        {error}
        {error.includes("登录") || error.includes("login") ? <Link href="/login" className="ml-2 font-semibold underline">去登录</Link> : null}
        {error.includes("quota") || error.includes("额度") ? <Link href="/dashboard" className="ml-2 font-semibold underline">去个人中心</Link> : null}
      </div>
    );
  }

  if (!result) return null;

  return (
    <div className="mt-4 rounded-lg border border-success/20 bg-success/10 px-3 py-3 text-sm font-medium text-success">
      <p>转换完成，剩余 {result.quota?.remainingQuota ?? "-"} 次。</p>
      {result.downloadUrl ? (
        <Button asChild className="mt-3" size="sm" variant="secondary">
          <a href={result.downloadUrl}>
            <Download className="h-4 w-4" />
            下载 PDF
          </a>
        </Button>
      ) : null}
    </div>
  );
}

export function OfficeConvertPanel() {
  const [conversionType, setConversionType] = useState<ConversionType>("word-to-pdf");
  const [file, setFile] = useState<File | null>(null);
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ConvertResult | null>(null);
  const singleInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const current = options.find((option) => option.type === conversionType) ?? options[0];
  const isImageMode = conversionType === "image-to-pdf";
  const selectedCount = isImageMode ? imageFiles.length : file ? 1 : 0;
  const pickerHint = isImageMode ? `选择图片（可多选） · ${current.hint}` : `选择文件 · ${current.hint}`;

  function resetState() {
    setError("");
    setResult(null);
  }

  function addImageFiles(files: File[]) {
    setImageFiles((previous) => {
      const combined = [...previous];
      for (const next of files) {
        const exists = combined.some(
          (currentFile) =>
            currentFile.name === next.name &&
            currentFile.size === next.size &&
            currentFile.lastModified === next.lastModified,
        );
        if (!exists) combined.push(next);
      }
      setFile(combined[0] ?? null);
      return combined;
    });
  }

  async function submit() {
    resetState();
    if (isImageMode && !imageFiles.length) {
      setError("请先选择图片");
      return;
    }
    if (!isImageMode && !file) {
      setError("请先选择文件");
      return;
    }
    if (isImageMode && imageFiles.length > 20) {
      setError("图片转 PDF 最多支持 20 张图片");
      return;
    }

    const totalImageSize = imageFiles.reduce((sum, image) => sum + image.size, 0);
    if (isImageMode && totalImageSize > 50 * 1024 * 1024) {
      setError("图片总大小不能超过 50MB");
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      if (isImageMode) {
        imageFiles.forEach((image) => formData.append("file", image));
      } else if (file) {
        formData.append("file", file);
      }
      formData.append("conversionType", conversionType);
      const response = await fetch("/api/document/convert", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Idempotency-Key": createIdempotencyKey("document") },
        body: formData,
      });
      const payload = await response.json();
      if (!payload.ok) {
        throw new Error(payload.error?.message ?? "文档转换失败，未生成文件");
      }
      setResult(payload.data as ConvertResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : "文档转换失败，未生成文件");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="mt-6 rounded-2xl border border-line bg-white p-5 shadow-soft">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-ink">文档转 PDF</h2>
          <p className="mt-1 text-sm leading-6 text-muted">使用 Gotenberg 转换本地上传文件，结果仍走受保护下载；本阶段不支持 URL 转 PDF。</p>
        </div>
        <div className="grid rounded-lg border border-line bg-wash p-1 text-sm font-semibold sm:grid-cols-3 lg:grid-cols-6">
          {options.map((option) => (
            <button
              key={option.type}
              className={`rounded-md px-4 py-2 transition ${conversionType === option.type ? "bg-white text-accent shadow-sm" : "text-muted hover:text-accent"}`}
              onClick={() => {
                setConversionType(option.type);
                setFile(null);
                setImageFiles([]);
                resetState();
              }}
              type="button"
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-[1fr_auto] md:items-center">
        <button
          className="focus-ring inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-accent/60 bg-white px-4 py-2 text-sm font-semibold text-accent transition hover:bg-accent-soft"
          onClick={() => {
            if (isImageMode) {
              imageInputRef.current?.click();
            } else {
              singleInputRef.current?.click();
            }
          }}
          type="button"
        >
          <span className="flex min-w-0 items-center gap-2">
            <FileText className="h-4 w-4 shrink-0" />
            <span className="truncate">
              {selectedCount ? `已选择 ${selectedCount} 个文件` : pickerHint}
            </span>
          </span>
        </button>
        <input
          key="image-to-pdf-multiple"
          ref={imageInputRef}
          className="sr-only"
          type="file"
          multiple={true}
          accept={imageAccept}
          onChange={(event) => {
            const files = Array.from(event.target.files ?? []);
            addImageFiles(files);
            event.currentTarget.value = "";
            resetState();
          }}
        />
        <input
          key={`${conversionType}-single`}
          ref={singleInputRef}
          className="sr-only"
          type="file"
          accept={current.accept}
          onChange={(event) => {
            const files = Array.from(event.target.files ?? []);
            setFile(files[0] ?? null);
            setImageFiles([]);
            resetState();
          }}
        />
        <Button onClick={submit} disabled={loading || selectedCount === 0}>
          {loading ? "转换中..." : "开始转换"}
        </Button>
        {isImageMode ? <p className="text-xs leading-5 text-subtle md:col-span-2">图片转 PDF 首次选择即支持多选；也可以重复点击追加图片。最多 20 张，总大小不超过 50MB。</p> : null}
      </div>

      {isImageMode && imageFiles.length ? (
        <div className="mt-3 grid gap-2">
          {imageFiles.map((image, index) => (
            <div key={`${image.name}-${image.lastModified}-${index}`} className="flex min-w-0 items-center gap-2 rounded-lg border border-line bg-wash px-3 py-2 text-sm text-muted">
              <FileText className="h-4 w-4 shrink-0 text-accent" />
              <span className="truncate">{index + 1}. {image.name}</span>
            </div>
          ))}
        </div>
      ) : null}

      <p className="mt-3 text-xs leading-5 text-subtle">URL 转 PDF、远程网页抓取、远程图片 URL 暂不支持；HTML 内外链资源会被安全忽略。</p>
      <ResultBox error={error} result={result} />
    </section>
  );
}
