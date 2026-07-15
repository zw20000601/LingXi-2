"use client";

import { useState } from "react";
import { CheckCircle2, UploadCloud } from "lucide-react";

type UploadMeta = {
  originalName: string;
  safeName: string;
  size: number;
  mimeType: string;
  extension: string;
};

export function UploadValidator({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [file, setFile] = useState<UploadMeta | null>(null);

  async function validate(selected: File | null) {
    setError("");
    setFile(null);
    if (!selected) return;
    setLoading(true);
    const formData = new FormData();
    formData.append("file", selected);
    const response = await fetch("/api/uploads/validate", { method: "POST", body: formData });
    const payload = await response.json();
    setLoading(false);
    if (!payload.ok) {
      setError(payload.error?.message ?? "文件校验失败");
      return;
    }
    setFile(payload.data.file);
  }

  return (
    <div className="rounded-2xl border border-dashed border-accent/40 bg-accent-soft/55 p-8">
      <div className="flex flex-col items-center justify-center gap-4 text-center">
        <span className="grid h-16 w-16 place-items-center rounded-2xl bg-white text-accent shadow-soft">
          <UploadCloud className="h-8 w-8" />
        </span>
        <div>
          <h3 className="text-lg font-bold text-ink">{title}</h3>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted">{description}</p>
        </div>
        <label className="focus-ring inline-flex h-11 cursor-pointer items-center justify-center rounded-lg border border-accent bg-accent px-5 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(22,119,255,0.22)] transition hover:bg-accent-dark">
          {loading ? "校验中..." : "选择文件"}
          <input className="sr-only" type="file" onChange={(event) => validate(event.target.files?.[0] ?? null)} />
        </label>
        <p className="text-xs text-subtle">单个文件最大 200MB，处理完成后自动清理。</p>
      </div>
      {error ? <p className="mt-4 rounded-lg bg-failure/10 px-3 py-2 text-sm font-medium text-failure">{error}</p> : null}
      {file ? (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2 rounded-lg bg-success/10 px-3 py-2 text-sm font-medium text-success">
          <CheckCircle2 className="h-4 w-4" />
          文件已通过安全校验：{file.safeName}，{Math.round(file.size / 1024)} KB，{file.extension}
        </div>
      ) : null}
    </div>
  );
}
