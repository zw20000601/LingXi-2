"use client";

import { useCallback, useEffect, useState } from "react";
import { Database, FolderCheck, HeartPulse, RefreshCw, Server } from "lucide-react";
import { SectionHeading } from "@/components/shared/section-heading";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api-client";

type HealthData = {
  checkedAt: string;
  database: { reachable: boolean; latencyMs: number; type: string; version: string; size: string; lastBackup: string };
  gotenberg: { enabled: boolean; reachable: boolean; status: string; latencyMs: number | null };
  storage: { accessible: boolean; writable: boolean; directories: Array<{ name: string; accessible: boolean; writable: boolean }> };
  environment: Record<string, "configured" | "missing">;
  disk: { status: string; freeBytes: number | null };
};

function formatBytes(value: number | null) {
  if (value === null) return "unsupported";
  if (value < 1024 * 1024 * 1024) return `${Math.round(value / 1024 / 1024)} MB`;
  return `${(value / 1024 / 1024 / 1024).toFixed(1)} GB`;
}

export function SystemHealthClient() {
  const [data, setData] = useState<HealthData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true); setError("");
    const result = await apiFetch<HealthData>("/api/admin/system-health");
    setLoading(false);
    if (result.ok) setData(result.data); else setError(result.error.message);
  }, []);
  useEffect(() => { void load(); }, [load]);

  return (
    <main className="space-y-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
        <SectionHeading title="系统健康检查" description="仅管理员可访问。页面只展示状态，不展示连接串、密钥或服务器路径。" />
        <Button variant="secondary" onClick={() => void load()} disabled={loading}><RefreshCw className="h-4 w-4" />{loading ? "检查中" : "重新检查"}</Button>
      </div>
      {error ? <p className="rounded-xl border border-failure/20 bg-failure/10 p-4 text-sm text-failure">{error}</p> : null}
      {loading && !data ? <div className="rounded-xl border border-line bg-white p-5 text-sm text-muted">正在检查系统状态...</div> : null}
      {data ? <>
        <div className="grid gap-4 lg:grid-cols-3">
          <HealthCard icon={<Database className="h-5 w-5" />} title="PostgreSQL" healthy={data.database.reachable} details={[`${data.database.type} · ${data.database.latencyMs} ms`, `版本：${data.database.version}`, `数据规模：${data.database.size}`, `最近备份：${data.database.lastBackup}`]} />
          <HealthCard icon={<HeartPulse className="h-5 w-5" />} title="Gotenberg" healthy={data.gotenberg.enabled && data.gotenberg.reachable} details={[data.gotenberg.enabled ? "已启用" : "未启用", `状态：${data.gotenberg.status}`, `响应：${data.gotenberg.latencyMs ?? "-"} ms`]} />
          <HealthCard icon={<FolderCheck className="h-5 w-5" />} title="本地存储" healthy={data.storage.accessible && data.storage.writable} details={data.storage.directories.map((item) => `${item.name}：${item.accessible && item.writable ? "可读写" : "不可用"}`)} />
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="rounded-xl border border-line bg-white p-5"><div className="flex items-center gap-2"><Server className="h-5 w-5 text-accent" /><h2 className="font-semibold text-ink">环境配置</h2></div><div className="mt-4 grid gap-2 sm:grid-cols-2">{Object.entries(data.environment).map(([name, status]) => <div key={name} className="flex items-center justify-between rounded-lg bg-panel px-3 py-2 text-sm"><span className="font-mono text-xs text-ink">{name}</span><span className={status === "configured" ? "text-success" : "text-failure"}>{status}</span></div>)}</div></section>
          <section className="rounded-xl border border-line bg-white p-5"><h2 className="font-semibold text-ink">磁盘状态</h2><p className="mt-3 text-2xl font-semibold text-ink">{data.disk.status === "available" ? formatBytes(data.disk.freeBytes) : "unsupported"}</p><p className="mt-1 text-sm text-muted">storage 所在文件系统的可用空间。当前检查时间：{new Date(data.checkedAt).toLocaleString()}</p></section>
        </div>
      </> : null}
    </main>
  );
}

function HealthCard({ icon, title, healthy, details }: { icon: React.ReactNode; title: string; healthy: boolean; details: string[] }) {
  return <section className="rounded-xl border border-line bg-white p-5"><div className="flex items-center justify-between"><div className="flex items-center gap-2 text-accent">{icon}<h2 className="font-semibold text-ink">{title}</h2></div><span className={healthy ? "rounded-full bg-success/10 px-2 py-1 text-xs text-success" : "rounded-full bg-failure/10 px-2 py-1 text-xs text-failure"}>{healthy ? "正常" : "需关注"}</span></div><div className="mt-4 space-y-1 text-sm text-muted">{details.map((detail) => <p key={detail}>{detail}</p>)}</div></section>;
}
