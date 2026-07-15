"use client";

import { useCallback, useEffect, useState } from "react";
import { BarChart3, RefreshCw } from "lucide-react";
import { SectionHeading } from "@/components/shared/section-heading";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/api-client";

type MonitoringData = {
  summary: { total: number; success: number; failed: number; successRate: number | null; averageDurationMs: number | null };
  byTool: Array<{ toolName: string; toolType: string; total: number; success: number; failed: number }>;
};

function formatDuration(value: number | null) {
  if (value === null) return "暂无完成任务";
  if (value < 1000) return `${value} ms`;
  return `${(value / 1000).toFixed(1)} 秒`;
}

export function AdminTaskMonitoringClient() {
  const [data, setData] = useState<MonitoringData | null>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const params = new URLSearchParams();
    if (from) params.set("from", new Date(from).toISOString());
    if (to) params.set("to", new Date(to).toISOString());
    const result = await apiFetch<MonitoringData>(`/api/admin/task-monitoring?${params.toString()}`);
    setLoading(false);
    if (result.ok) setData(result.data);
    else setError(result.error.message);
  }, [from, to]);

  useEffect(() => {
    void load();
  }, [load]);

  const metrics = data
    ? [
        ["任务总数", data.summary.total],
        ["成功任务", data.summary.success],
        ["失败任务", data.summary.failed],
        ["成功率", data.summary.successRate === null ? "-" : `${data.summary.successRate}%`],
        ["平均处理", formatDuration(data.summary.averageDurationMs)],
      ]
    : [];

  return (
    <section className="rounded-xl border border-line bg-white p-5">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
        <SectionHeading title="转换任务监控" description="数据直接汇总自 ToolTask；默认展示今日创建的任务。" />
        <div className="flex items-center gap-2">
          <Input aria-label="统计开始时间" type="datetime-local" value={from} onChange={(event) => setFrom(event.target.value)} className="w-auto" />
          <Input aria-label="统计结束时间" type="datetime-local" value={to} onChange={(event) => setTo(event.target.value)} className="w-auto" />
          <Button size="sm" variant="secondary" onClick={() => void load()} disabled={loading}>
            <RefreshCw className="h-4 w-4" />{loading ? "加载中" : "刷新"}
          </Button>
        </div>
      </div>
      {error ? <p className="rounded-lg bg-failure/10 px-3 py-2 text-sm text-failure">{error}</p> : null}
      {!error && loading ? <p className="text-sm text-muted">正在汇总任务数据...</p> : null}
      {!error && !loading && data ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {metrics.map(([label, value]) => (
              <div key={String(label)} className="rounded-lg border border-line bg-panel p-3">
                <p className="text-xs text-muted">{label}</p>
                <p className="mt-1 text-lg font-semibold text-ink">{value}</p>
              </div>
            ))}
          </div>
          <div className="mt-5 overflow-x-auto">
            {data.byTool.length ? (
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead className="border-b border-line text-xs text-muted"><tr><th className="pb-2 font-medium">工具</th><th className="pb-2 font-medium">类型</th><th className="pb-2 font-medium">使用次数</th><th className="pb-2 font-medium">成功</th><th className="pb-2 font-medium">失败</th></tr></thead>
                <tbody>{data.byTool.map((item) => <tr key={`${item.toolType}-${item.toolName}`} className="border-b border-line/70 last:border-0"><td className="py-3 font-medium text-ink">{item.toolName}</td><td className="py-3 text-muted">{item.toolType}</td><td className="py-3">{item.total}</td><td className="py-3 text-success">{item.success}</td><td className="py-3 text-failure">{item.failed}</td></tr>)}</tbody>
              </table>
            ) : <div className="flex items-center gap-2 rounded-lg bg-panel p-4 text-sm text-muted"><BarChart3 className="h-4 w-4" />当前时间范围暂无任务。</div>}
          </div>
        </>
      ) : null}
    </section>
  );
}
